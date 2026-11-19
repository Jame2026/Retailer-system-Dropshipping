//! Port of `server/controllers/sourcing.controller.ts` business logic.
//!
//! Behaviour preserved from Node:
//! * sourcing submissions are validated with `createSourcingQuerySchema`;
//! * a CJ submission failure never blocks the local record (the error is
//!   logged and `supplierResponse` stays `null`);
//! * `GET /requests` is newest-first, capped at 50, and enriched with
//!   `productName` / `supplierNumber`;
//! * `/cj/account` is cached for 30 seconds with the same default payload.

use std::time::Duration;

use serde::Deserialize;
use serde_json::{json, Map, Value};
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::ApiError;
use crate::integrations::suppliers::cj::product::CjProductService;
use crate::integrations::suppliers::cj::sourcing::CjSourcingService;
use crate::integrations::suppliers::cj::CjOrderService;
use crate::modules::AppState;
use crate::types::{CjSourcingQueryPayload, SupplierType};
use crate::validators::catalog::CreateSourcingQueryInput;

const ACCOUNT_CACHE_KEY: &str = "cj_account_info";
const ACCOUNT_CACHE_TTL: Duration = Duration::from_secs(30);

/// `SourcingRequest` row, serialized with the Prisma field names.
#[derive(Debug, Clone, FromRow, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SourcingRequestRow {
    pub id: String,
    #[sqlx(rename = "productUrl")]
    pub product_url: String,
    #[sqlx(rename = "targetPrice")]
    pub target_price: Option<f64>,
    #[sqlx(rename = "estimatedDailyOrders")]
    pub estimated_daily_orders: Option<i32>,
    pub notes: Option<String>,
    pub status: String,
    #[sqlx(rename = "supplierType")]
    pub supplier_type: SupplierType,
    #[sqlx(rename = "supplierProductId")]
    pub supplier_product_id: Option<String>,
    #[sqlx(rename = "suggestedSku")]
    pub suggested_sku: Option<String>,
    #[sqlx(rename = "quotedCost")]
    pub quoted_cost: Option<f64>,
    #[sqlx(rename = "createdAt")]
    pub created_at: chrono::DateTime<chrono::Utc>,
    #[sqlx(rename = "updatedAt")]
    pub updated_at: chrono::DateTime<chrono::Utc>,
}

/// `GET /api/sourcing/cj/products` query string.
#[derive(Debug, Default, Deserialize)]
pub struct CjProductsQuery {
    pub keyword: Option<String>,
    #[serde(rename = "categoryId")]
    pub category_id: Option<String>,
    pub page: Option<String>,
    #[serde(rename = "pageSize")]
    pub page_size: Option<String>,
    #[serde(rename = "minPrice")]
    pub min_price: Option<String>,
    #[serde(rename = "maxPrice")]
    pub max_price: Option<String>,
    #[serde(rename = "countryCode")]
    pub country_code: Option<String>,
}

/// `GET /api/sourcing/search` query string.
#[derive(Debug, Default, Deserialize)]
pub struct SearchQuery {
    pub keyword: Option<String>,
    pub page: Option<String>,
    #[serde(rename = "pageSize")]
    pub page_size: Option<String>,
}

/// `POST /api/sourcing/request`. Returns `(request, supplierResponse)`.
pub async fn submit_sourcing_request(
    state: &AppState,
    input: CreateSourcingQueryInput,
) -> Result<(Value, Value), ApiError> {
    let input = input.validate()?;

    let mut supplier_response: Option<Value> = None;
    let mut source_number: Option<String> = None;

    if input.supplier_type == SupplierType::Cj {
        let payload = CjSourcingQueryPayload {
            product_url: input.product_url.clone(),
            // The controller always hands CJ a non-empty name:
            // `validated.productName || 'Custom Sourced Item'`.
            product_name: Some(
                non_empty(input.product_name.as_deref())
                    .unwrap_or("Custom Sourced Item")
                    .to_string(),
            ),
            product_image: input.product_image.clone(),
            target_price: input.target_price,
            estimated_daily_orders: input.estimated_daily_orders.map(|value| value as i32),
            notes: input.notes.clone(),
        };

        match CjSourcingService::new(&state.cj)
            .create_sourcing_query(&payload)
            .await
        {
            Ok(response) => {
                source_number = response
                    .pointer("/data/sourceNumber")
                    .and_then(id_string)
                    .or_else(|| response.pointer("/data/cjSourcingId").and_then(id_string));
                supplier_response = Some(response);
            }
            Err(error) => {
                // Keep the local record even if CJ experiences a delay.
                tracing::warn!(error = %error, "CJ sourcing submission failed; keeping local record");
            }
        }
    }

    let suggested_sku = non_empty(input.product_name.as_deref()).unwrap_or("Custom Product");

    let pool = state.db()?;
    let row: SourcingRequestRow = sqlx::query_as(
        r#"
        INSERT INTO "SourcingRequest"
          ("id", "productUrl", "targetPrice", "estimatedDailyOrders", "notes",
           "status", "supplierType", "supplierProductId", "suggestedSku", "updatedAt")
        VALUES ($1, $2, $3, $4, $5, 'PENDING', $6, $7, $8, NOW())
        RETURNING *
        "#,
    )
    .bind(Uuid::new_v4().to_string())
    .bind(&input.product_url)
    .bind(input.target_price)
    .bind(input.estimated_daily_orders.map(|value| value as i32))
    .bind(&input.notes)
    .bind(input.supplier_type)
    .bind(&source_number)
    .bind(suggested_sku)
    .fetch_one(pool)
    .await?;

    Ok((
        serde_json::to_value(&row)?,
        supplier_response.unwrap_or(Value::Null),
    ))
}

/// `GET /api/sourcing/requests`: newest 50 with the controller enrichment.
pub async fn list_sourcing_requests(pool: &PgPool) -> Result<Vec<Value>, ApiError> {
    let rows: Vec<SourcingRequestRow> =
        sqlx::query_as(r#"SELECT * FROM "SourcingRequest" ORDER BY "createdAt" DESC LIMIT 50"#)
            .fetch_all(pool)
            .await?;

    rows.iter().map(enrich_request).collect()
}

/// `GET /api/sourcing/cj/products`.
pub async fn list_cj_products(state: &AppState, query: &CjProductsQuery) -> Value {
    let mut params = Map::new();

    if let Some(keyword) = non_empty(query.keyword.as_deref()) {
        params.insert("keyWord".into(), json!(keyword));
    }
    if let Some(category_id) = non_empty(query.category_id.as_deref()) {
        params.insert("categoryId".into(), json!(category_id));
    }
    if let Some(country_code) = non_empty(query.country_code.as_deref()) {
        params.insert("countryCode".into(), json!(country_code));
    }
    if let Some(min_price) = query_number(query.min_price.as_deref()) {
        params.insert("minPrice".into(), json!(min_price));
    }
    if let Some(max_price) = query_number(query.max_price.as_deref()) {
        params.insert("maxPrice".into(), json!(max_price));
    }

    params.insert(
        "pageNum".into(),
        json!(query_integer(query.page.as_deref()).unwrap_or(1)),
    );
    params.insert(
        "pageSize".into(),
        json!(query_integer(query.page_size.as_deref()).unwrap_or(20)),
    );

    CjProductService::new(&state.cj, &state.pricing)
        .list_products(&Value::Object(params))
        .await
}

/// `GET /api/sourcing/cj/categories`.
pub async fn list_cj_categories(state: &AppState) -> Vec<Value> {
    CjProductService::new(&state.cj, &state.pricing)
        .get_categories()
        .await
}

/// `GET /api/sourcing/cj/warehouses`.
pub async fn list_cj_warehouses(state: &AppState) -> Vec<Value> {
    CjProductService::new(&state.cj, &state.pricing)
        .get_global_warehouses()
        .await
}

/// `GET /api/sourcing/cj/account`, cached for 30 seconds.
pub async fn cj_account_info(state: &AppState) -> Result<Value, ApiError> {
    let cache = state.cj.cache.clone();
    let client = state.cj.clone();

    cache
        .fetch_or_dedupe(ACCOUNT_CACHE_KEY, ACCOUNT_CACHE_TTL, || async move {
            let balance = CjOrderService::new(&client).get_balance().await;
            let open_id = client.open_id().await.filter(|value| !value.is_empty());

            Ok::<Value, ApiError>(json!({
                "connected": true,
                "openId": match open_id {
                    Some(open_id) => json!(open_id),
                    None => json!(59360),
                },
                "balance": balance.unwrap_or_else(|| json!({
                    "amount": 0,
                    "noWithdrawalAmount": 0,
                    "freezeAmount": 0,
                })),
                "serviceStatus": "ONLINE_ACTIVE",
            }))
        })
        .await
}

/// `GET /api/sourcing/cj/product/:pid` and `/api/sourcing/product/:pid`.
pub async fn get_supplier_product_details(
    state: &AppState,
    pid: &str,
) -> Result<Option<Value>, ApiError> {
    Ok(CjProductService::new(&state.cj, &state.pricing)
        .get_product_detail(pid)
        .await)
}

/// `GET /api/sourcing/search`.
pub async fn search_supplier_catalog(
    state: &AppState,
    keyword: Option<&str>,
    page: Option<&str>,
    page_size: Option<&str>,
) -> Result<Value, ApiError> {
    let keyword =
        non_empty(keyword).ok_or_else(|| ApiError::bad("keyword query parameter is required"))?;

    let page_num = query_integer(page).unwrap_or(1);
    let page_size = query_integer(page_size).unwrap_or(20);

    CjSourcingService::new(&state.cj)
        .search_product(keyword, page_num, page_size)
        .await
}

fn enrich_request(row: &SourcingRequestRow) -> Result<Value, ApiError> {
    let mut value = serde_json::to_value(row)?;

    if let Some(object) = value.as_object_mut() {
        let product_name =
            non_empty(row.suggested_sku.as_deref()).unwrap_or("Custom Sourced Product");
        object.insert("productName".into(), json!(product_name));
        object.insert(
            "supplierNumber".into(),
            json!(non_empty(row.supplier_product_id.as_deref())),
        );
    }

    Ok(value)
}

fn non_empty(value: Option<&str>) -> Option<&str> {
    value.filter(|text| !text.is_empty())
}

/// `sourceNumber || cjSourcingId` coercion (string or numeric ids).
fn id_string(value: &Value) -> Option<String> {
    match value {
        Value::String(text) if !text.is_empty() => Some(text.clone()),
        Value::Number(number) => Some(number.to_string()),
        _ => None,
    }
}

/// JavaScript `Number(value)` for non-empty query strings.
pub fn query_number(value: Option<&str>) -> Option<f64> {
    let raw = value?;
    if raw.is_empty() {
        return None;
    }

    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Some(0.0);
    }

    trimmed
        .parse::<f64>()
        .ok()
        .filter(|value| value.is_finite())
}

fn query_integer(value: Option<&str>) -> Option<i64> {
    query_number(value).map(|value| value as i64)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn row(suggested_sku: Option<&str>, supplier_product_id: Option<&str>) -> SourcingRequestRow {
        SourcingRequestRow {
            id: "id-1".into(),
            product_url: "https://example.com/p/1".into(),
            target_price: Some(9.5),
            estimated_daily_orders: Some(10),
            notes: None,
            status: "PENDING".into(),
            supplier_type: SupplierType::Cj,
            supplier_product_id: supplier_product_id.map(str::to_string),
            suggested_sku: suggested_sku.map(str::to_string),
            quoted_cost: None,
            created_at: chrono::Utc::now(),
            updated_at: chrono::Utc::now(),
        }
    }

    #[test]
    fn request_serialization_uses_prisma_field_names() {
        let value = serde_json::to_value(row(Some("Lamp"), Some("CJ-1"))).unwrap();
        assert_eq!(value["productUrl"], json!("https://example.com/p/1"));
        assert_eq!(value["supplierType"], json!("CJ"));
        assert_eq!(value["suggestedSku"], json!("Lamp"));
        assert_eq!(value["supplierProductId"], json!("CJ-1"));
        assert!(value.get("product_url").is_none());
        assert!(value.get("quotedCost").is_some());
    }

    #[test]
    fn list_enrichment_matches_controller_defaults() {
        let value = enrich_request(&row(None, None)).unwrap();
        assert_eq!(value["productName"], json!("Custom Sourced Product"));
        assert_eq!(value["supplierNumber"], Value::Null);

        let value = enrich_request(&row(Some(""), Some(""))).unwrap();
        assert_eq!(value["productName"], json!("Custom Sourced Product"));
        assert_eq!(value["supplierNumber"], Value::Null);

        let value = enrich_request(&row(Some("Lamp"), Some("CJ-9"))).unwrap();
        assert_eq!(value["productName"], json!("Lamp"));
        assert_eq!(value["supplierNumber"], json!("CJ-9"));
    }

    #[test]
    fn query_numbers_follow_javascript_number_semantics() {
        assert_eq!(query_number(None), None);
        assert_eq!(query_number(Some("")), None);
        assert_eq!(query_number(Some("  ")), Some(0.0));
        assert_eq!(query_number(Some("12")), Some(12.0));
        assert_eq!(query_number(Some("1.5")), Some(1.5));
        assert_eq!(query_number(Some("12abc")), None);
        assert_eq!(query_integer(Some("42")), Some(42));
    }
}
