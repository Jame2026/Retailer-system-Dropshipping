//! `/api/catalog/*` routes. Ported from `server/routes/api/catalog.routes.ts`
//! and `server/controllers/catalog.controller.ts`.

use axum::extract::rejection::QueryRejection;
use axum::extract::{Path, Query, State};
use axum::routing::{get, post};
use axum::{Json, Router};
use serde::Deserialize;
use serde_json::{json, Value};

use crate::error::ApiError;
use crate::integrations::suppliers::cj::product::CjProductService;
use crate::json::ApiJson;
use crate::middleware::auth::AuthAdmin;
use crate::modules::catalog::service::{self, StorefrontFilterOptions};
use crate::modules::suppliers::mapping::{CreateSkuMappingDto, MappingService};
use crate::modules::AppState;
use crate::validators::catalog::{
    CreateSkuMappingInput, PricingFormulaInput, SavePricingRulesInput,
};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/products", get(get_products))
        .route("/products/{id}", get(get_product_by_id))
        .route("/categories", get(get_categories))
        .route("/mappings", get(get_mappings).post(save_mapping))
        .route("/mappings/{id}", axum::routing::delete(delete_mapping))
        .route("/pricing-preview", post(calculate_price_preview))
        .route(
            "/pricing-rules",
            get(get_pricing_rules).post(save_pricing_rules),
        )
}

// ---------------------------------------------------------------------------
// Query parsing helpers (JavaScript `Number` / truthiness compatible)
// ---------------------------------------------------------------------------

#[derive(Debug, Deserialize)]
struct ProductQuery {
    category: Option<String>,
    tag: Option<String>,
    search: Option<String>,
    #[serde(rename = "minPrice")]
    min_price: Option<String>,
    #[serde(rename = "maxPrice")]
    max_price: Option<String>,
    brand: Option<String>,
    #[serde(rename = "sortBy")]
    sort_by: Option<String>,
    page: Option<String>,
    limit: Option<String>,
}

#[derive(Debug, Deserialize)]
struct MappingQuery {
    page: Option<String>,
    limit: Option<String>,
}

/// `Number(raw)`, with `None` standing in for NaN.
fn js_number(raw: Option<&str>) -> Option<f64> {
    let raw = raw?;
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Some(0.0);
    }
    trimmed
        .parse::<f64>()
        .ok()
        .filter(|number| number.is_finite())
}

/// Controller reads `page ? Number(page) : 1`, then the service applies
/// `Math.max(1, page || 1)`: NaN and 0 both collapse to 1.
fn page_param(raw: Option<&str>, default: i64) -> i64 {
    match raw {
        None => default,
        Some(value) if value.is_empty() => default,
        Some(value) => match js_number(Some(value)) {
            Some(number) if number != 0.0 => number.max(1.0) as i64,
            _ => 1,
        },
    }
}

/// Products default to 12 in the controller and to 16 when the query value is
/// present but not a number (NaN is falsy, so `options.limit || 16` wins).
fn product_limit(raw: Option<&str>) -> i64 {
    match raw {
        None => 12,
        Some(value) if value.is_empty() => 12,
        Some(value) => match js_number(Some(value)) {
            Some(number) if number != 0.0 => number.max(1.0) as i64,
            _ => 16,
        },
    }
}

fn optional_number(raw: Option<&str>) -> Option<f64> {
    match raw {
        None => None,
        Some(value) if value.is_empty() => None,
        Some(value) => js_number(Some(value)),
    }
}

fn query_error(rejection: QueryRejection) -> ApiError {
    ApiError::bad(rejection.body_text())
}

// ---------------------------------------------------------------------------
// Storefront
// ---------------------------------------------------------------------------

async fn get_products(
    State(state): State<AppState>,
    query: Result<Query<ProductQuery>, QueryRejection>,
) -> Result<Json<Value>, ApiError> {
    let Query(query) = query.map_err(query_error)?;

    let options = StorefrontFilterOptions {
        category: query.category.filter(|value| !value.is_empty()),
        tag: query.tag.filter(|value| !value.is_empty()),
        search: query.search.filter(|value| !value.is_empty()),
        min_price: optional_number(query.min_price.as_deref()),
        max_price: optional_number(query.max_price.as_deref()),
        brand: query.brand,
        sort_by: query
            .sort_by
            .filter(|value| !value.is_empty())
            .unwrap_or_else(|| "featured".to_string()),
        page: page_param(query.page.as_deref(), 1),
        limit: product_limit(query.limit.as_deref()),
    };

    let cj = CjProductService::new(&state.cj, &state.pricing);
    let data = service::get_storefront_products(&cj, state.pg.as_deref(), options).await;

    Ok(Json(json!({ "success": true, "data": data })))
}

async fn get_product_by_id(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<Json<Value>, ApiError> {
    let cj = CjProductService::new(&state.cj, &state.pricing);
    let product = match cj.get_product_detail(&id).await {
        Some(detail) => service::storefront_product_detail(&detail, &state.pricing, &id),
        None => None,
    };

    match product {
        Some(product) => Ok(Json(json!({ "success": true, "data": product }))),
        None => Err(ApiError::not_found("Product not found")),
    }
}

async fn get_categories(State(state): State<AppState>) -> Json<Value> {
    let cj = CjProductService::new(&state.cj, &state.pricing);
    let meta = service::get_storefront_meta(&cj).await;
    Json(json!({ "success": true, "data": meta }))
}

// ---------------------------------------------------------------------------
// SKU mappings
// ---------------------------------------------------------------------------

async fn get_mappings(
    State(state): State<AppState>,
    query: Result<Query<MappingQuery>, QueryRejection>,
) -> Result<Json<Value>, ApiError> {
    let Query(query) = query.map_err(query_error)?;
    let page = page_param(query.page.as_deref(), 1);
    let limit = match query.limit.as_deref() {
        None => 50,
        Some(value) if value.is_empty() => 50,
        Some(value) => js_number(Some(value))
            .filter(|number| *number != 0.0)
            .map(|number| (number as i64).max(1))
            .unwrap_or(50),
    };

    let cj = CjProductService::new(&state.cj, &state.pricing);
    let pool = state.db()?;
    let data = service::list_mappings(pool, &cj, &state.pricing, page, limit).await?;

    Ok(Json(json!({ "success": true, "data": data })))
}

async fn save_mapping(
    State(state): State<AppState>,
    _admin: AuthAdmin,
    ApiJson(input): ApiJson<CreateSkuMappingInput>,
) -> Result<Json<Value>, ApiError> {
    let input = input.validate()?;
    let dto = CreateSkuMappingDto {
        store_sku: input.store_sku,
        product_name: input.product_name,
        primary_supplier: input.primary_supplier,
        primary_supplier_sku: input.primary_supplier_sku,
        primary_supplier_pid: input.primary_supplier_pid,
        primary_supplier_vid: input.primary_supplier_vid,
        primary_cost_price: input.primary_cost_price,
        primary_shipping_cost: input.primary_shipping_cost,
        backup_supplier: input.backup_supplier,
        backup_supplier_sku: input.backup_supplier_sku,
        backup_supplier_pid: input.backup_supplier_pid,
        backup_supplier_vid: input.backup_supplier_vid,
        backup_cost_price: input.backup_cost_price,
        backup_shipping_cost: input.backup_shipping_cost,
        markup_multiplier: Some(input.markup_multiplier),
        shipping_buffer_usd: Some(input.shipping_buffer_usd),
        calculated_selling_price: input.calculated_selling_price,
    };

    let mapping = MappingService::upsert_mapping(state.db()?, &state.pricing, &dto).await?;

    Ok(Json(json!({
        "success": true,
        "message": "SKU mapping saved successfully",
        "data": mapping.to_json(),
    })))
}

async fn delete_mapping(
    State(state): State<AppState>,
    _admin: AuthAdmin,
    Path(id): Path<String>,
) -> Result<Json<Value>, ApiError> {
    let result = sqlx::query(r#"DELETE FROM "SkuMapping" WHERE id = $1"#)
        .bind(&id)
        .execute(state.db()?)
        .await?;

    if result.rows_affected() == 0 {
        return Err(ApiError::not_found("SKU mapping not found"));
    }

    Ok(Json(json!({
        "success": true,
        "message": "SKU mapping deleted successfully",
    })))
}

// ---------------------------------------------------------------------------
// Pricing
// ---------------------------------------------------------------------------

async fn calculate_price_preview(
    State(state): State<AppState>,
    ApiJson(input): ApiJson<PricingFormulaInput>,
) -> Result<Json<Value>, ApiError> {
    let input = input.validate()?;

    let result = state.pricing.calculate_selling_price(
        crate::modules::products::pricing::PricingCalculationInput {
            base_cost: input.base_cost,
            shipping_cost: input.shipping_cost,
            multiplier: Some(input.multiplier),
            buffer: Some(input.buffer),
            charm_pricing: input.charm_pricing,
        },
    )?;

    Ok(Json(json!({ "success": true, "data": result })))
}

async fn get_pricing_rules(State(state): State<AppState>) -> Result<Json<Value>, ApiError> {
    let rows: Vec<(String, String)> = sqlx::query_as(r#"SELECT key, value FROM "AppSetting""#)
        .fetch_all(state.db()?)
        .await?;

    let settings = service::parse_settings(&rows);
    let data = service::pricing_rules_response(&settings, &state.config);

    Ok(Json(json!({ "success": true, "data": data })))
}

async fn save_pricing_rules(
    State(state): State<AppState>,
    _admin: AuthAdmin,
    ApiJson(input): ApiJson<SavePricingRulesInput>,
) -> Result<Json<Value>, ApiError> {
    let input = input.validate()?;
    let pool = state.db()?;

    let mut entries: Vec<(&str, Value)> = vec![
        ("pricing.globalMultiplier", json!(input.global_multiplier)),
        ("pricing.shippingBuffer", json!(input.shipping_buffer)),
        (
            "pricing.charmPricingEnabled",
            json!(input.charm_pricing_enabled),
        ),
        ("pricing.charmCents", json!(input.charm_cents)),
        ("pricing.minMarginPercent", json!(input.min_margin_percent)),
        (
            "orders.holdDurationMinutes",
            json!(input.hold_duration_minutes),
        ),
        (
            "orders.autoDispatchEnabled",
            json!(input.auto_dispatch_enabled),
        ),
        (
            "orders.maxAutoFulfillAmount",
            json!(input.max_auto_fulfill_amount),
        ),
        (
            "billing.lowBalanceThreshold",
            json!(input.low_balance_threshold),
        ),
        ("system.currencySymbol", json!(input.currency_symbol)),
    ];
    if let Some(value) = &input.cj_api_key {
        entries.push(("cj.apiKey", json!(value)));
    }
    if let Some(value) = &input.cj_email {
        entries.push(("cj.email", json!(value)));
    }
    if let Some(value) = &input.zendrop_key {
        entries.push(("zendrop.apiKey", json!(value)));
    }

    let mut transaction = pool.begin().await?;
    for (key, value) in &entries {
        service::upsert_setting(&mut transaction, key, value).await?;
    }
    transaction.commit().await?;

    state.pricing.set_global_rules(
        input.global_multiplier,
        input.shipping_buffer,
        input.charm_pricing_enabled,
        input.charm_cents,
    );

    let mut updated_count = 0;
    if input.apply_to_existing_mappings {
        updated_count = state
            .pricing
            .apply_global_pricing(
                pool,
                input.global_multiplier,
                input.shipping_buffer,
                input.charm_pricing_enabled,
                input.charm_cents,
            )
            .await?;
    }

    let message = if input.apply_to_existing_mappings {
        format!("Pricing rules saved and applied to {updated_count} products.")
    } else {
        "Settings saved successfully.".to_string()
    };

    Ok(Json(json!({
        "success": true,
        "message": message,
        "updatedCount": updated_count,
        "data": input,
    })))
}
