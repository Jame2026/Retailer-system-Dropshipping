//! `/api/orders/*` routes. Ported from `server/routes/api/order.routes.ts`
//! and `server/controllers/order.controller.ts`.

use std::collections::HashMap;

use axum::extract::rejection::QueryRejection;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::routing::{get, patch, post};
use axum::{Json, Router};
use serde::Deserialize;
use serde_json::{json, Value};
use sqlx::PgPool;

use crate::error::ApiError;
use crate::json::ApiJson;
use crate::middleware::auth::AuthAdmin;
use crate::modules::AppState;
use crate::types::StoreOrderPayload;
use crate::validators::order::{ManualOrderOverrideInput, OverrideAction, UpdateOrderAddressInput};

use super::dispatcher;
use super::helpers::placeholder_image;
use super::ingest;
use super::service::{OrderRow, OrderService};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/", get(get_orders))
        .route("/override", post(manual_override))
        .route("/simulate", post(simulate_order))
        .route("/{id}", get(get_order_by_id))
        .route("/{id}/retry", post(retry_order))
        .route("/{id}/sync-cj", post(sync_cj_status))
        .route("/{id}/address", patch(update_address))
}

#[derive(Debug, Deserialize)]
struct GetOrdersQuery {
    status: Option<String>,
    search: Option<String>,
    page: Option<String>,
    limit: Option<String>,
}

fn number_param(raw: Option<&str>, default: i64) -> i64 {
    raw.and_then(|value| value.trim().parse::<i64>().ok())
        .unwrap_or(default)
}

async fn get_orders(
    State(state): State<AppState>,
    query: Result<Query<GetOrdersQuery>, QueryRejection>,
) -> Result<Json<Value>, ApiError> {
    let Query(query) = query.map_err(|rejection| ApiError::bad(rejection.body_text()))?;
    let pool = state.db()?;

    let page = number_param(query.page.as_deref(), 1);
    let limit = number_param(query.limit.as_deref(), 50);

    let result = OrderService::get_orders(
        pool,
        query.status.as_deref(),
        query.search.as_deref(),
        page,
        limit,
    )
    .await?;

    Ok(Json(json!({ "success": true, "data": result })))
}

/// Port of the image enrichment pass in `orderController.getOrderById`.
async fn enrich_items(pool: &PgPool, detail: &mut Value) -> Result<(), ApiError> {
    let Some(items) = detail.get_mut("items").and_then(Value::as_array_mut) else {
        return Ok(());
    };

    let mapping_ids: Vec<String> = items
        .iter()
        .filter_map(|item| {
            item.get("skuMappingId")
                .and_then(Value::as_str)
                .map(str::to_string)
        })
        .collect();

    let mut mappings: HashMap<String, Value> = HashMap::new();
    if !mapping_ids.is_empty() {
        let rows: Vec<(String, Value)> =
            sqlx::query_as(r#"SELECT id, to_jsonb(m) FROM "SkuMapping" m WHERE id = ANY($1)"#)
                .bind(&mapping_ids)
                .fetch_all(pool)
                .await?;
        mappings.extend(rows);
    }

    for item in items.iter_mut() {
        let Some(object) = item.as_object_mut() else {
            continue;
        };

        let sku_mapping = object
            .get("skuMappingId")
            .and_then(Value::as_str)
            .and_then(|id| mappings.get(id))
            .cloned();

        let existing_image = object
            .get("imageUrl")
            .and_then(Value::as_str)
            .filter(|value| !value.is_empty())
            .map(str::to_string);

        let mapping_image = sku_mapping
            .as_ref()
            .and_then(|mapping| mapping.get("productImage"))
            .and_then(Value::as_str)
            .filter(|value| !value.is_empty())
            .map(str::to_string);

        let title = object
            .get("title")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();

        let image = existing_image
            .or(mapping_image)
            .unwrap_or_else(|| placeholder_image(&title).to_string());

        object.insert("skuMapping".into(), sku_mapping.unwrap_or(Value::Null));
        object.insert("imageUrl".into(), Value::String(image));
    }

    Ok(())
}

async fn get_order_by_id(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<Json<Value>, ApiError> {
    let pool = state.db()?;

    let Some(mut detail) = OrderService::get_order_detail(pool, &id).await? else {
        return Err(ApiError::not_found("Order not found"));
    };

    let should_sync = detail
        .get("supplierOrderId")
        .and_then(Value::as_str)
        .filter(|value| !value.is_empty())
        .is_some()
        && detail.get("supplierType").and_then(Value::as_str) == Some("CJ")
        && detail.get("status").and_then(Value::as_str) != Some("DELIVERED");

    if should_sync {
        match OrderService::sync_cj_order_status(pool, &state.cj, &id).await {
            Ok(Some(_)) => {
                if let Some(refreshed) = OrderService::get_order_detail(pool, &id).await? {
                    detail = refreshed;
                }
            }
            Ok(None) => {}
            Err(err) => {
                tracing::warn!(order_id = %id, error = %err, "CJ status sync failed; keeping current order state")
            }
        }
    }

    enrich_items(pool, &mut detail).await?;

    Ok(Json(json!({ "success": true, "data": detail })))
}

fn order_data(order: Option<OrderRow>) -> Result<Value, ApiError> {
    match order {
        Some(order) => Ok(serde_json::to_value(order)?),
        None => Ok(Value::Null),
    }
}

async fn manual_override(
    State(state): State<AppState>,
    _admin: AuthAdmin,
    ApiJson(input): ApiJson<ManualOrderOverrideInput>,
) -> Result<Json<Value>, ApiError> {
    let input = input.validate()?;
    let pool = state.db()?;

    if OrderService::find_by_id(pool, &input.order_id)
        .await?
        .is_none()
    {
        // Node throws a plain Error here, which the handler maps to a 500.
        return Err(ApiError::internal("Order not found"));
    }

    let data = match input.action {
        OverrideAction::ReleaseNow
        | OverrideAction::RetryDispatch
        | OverrideAction::SwitchSupplier => {
            let updated = dispatcher::dispatch_order_to_supplier(
                &state,
                &input.order_id,
                input.target_supplier,
            )
            .await?;
            order_data(updated)?
        }
        OverrideAction::Cancel => {
            let cancelled = OrderService::cancel_order(
                pool,
                &state.cj,
                &input.order_id,
                input.notes.as_deref(),
            )
            .await?;
            order_data(cancelled)?
        }
        OverrideAction::SetManualReview => {
            let updated =
                OrderService::set_manual_review(pool, &input.order_id, input.notes.as_deref())
                    .await?;
            serde_json::to_value(updated)?
        }
    };

    Ok(Json(json!({
        "success": true,
        "message": format!("Action {} executed successfully", input.action.as_str()),
        "data": data,
    })))
}

async fn retry_order(
    State(state): State<AppState>,
    _admin: AuthAdmin,
    Path(id): Path<String>,
) -> Result<Json<Value>, ApiError> {
    let updated = dispatcher::dispatch_order_to_supplier(&state, &id, None).await?;

    Ok(Json(json!({
        "success": true,
        "message": "Order dispatch triggered",
        "data": order_data(updated)?,
    })))
}

async fn sync_cj_status(
    State(state): State<AppState>,
    _admin: AuthAdmin,
    Path(id): Path<String>,
) -> Result<Json<Value>, ApiError> {
    let pool = state.db()?;
    let updated = OrderService::sync_cj_order_status(pool, &state.cj, &id).await?;

    Ok(Json(json!({
        "success": true,
        "message": "CJ Order status synchronized",
        "data": order_data(updated)?,
    })))
}

async fn update_address(
    State(state): State<AppState>,
    _admin: AuthAdmin,
    Path(id): Path<String>,
    ApiJson(input): ApiJson<UpdateOrderAddressInput>,
) -> Result<Json<Value>, ApiError> {
    let input = input.validate()?;
    let pool = state.db()?;
    let updated = OrderService::update_order_address(pool, &id, &input).await?;

    Ok(Json(json!({
        "success": true,
        "message": "Address updated",
        "data": serde_json::to_value(updated)?,
    })))
}

async fn simulate_order(
    State(state): State<AppState>,
    ApiJson(payload): ApiJson<StoreOrderPayload>,
) -> Result<(StatusCode, Json<Value>), ApiError> {
    let order = ingest::ingest_store_order(&state, &payload).await?;

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "success": true,
            "message": "Simulated order created successfully",
            "data": order,
        })),
    ))
}
