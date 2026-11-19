//! `/api/sourcing/*` routes. Ported from `server/routes/api/sourcing.routes.ts`.

use axum::extract::rejection::QueryRejection;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::routing::{get, post};
use axum::{Json, Router};
use serde_json::{json, Value};

use crate::error::ApiError;
use crate::json::ApiJson;
use crate::middleware::auth::AuthAdmin;
use crate::modules::AppState;
use crate::validators::catalog::CreateSourcingQueryInput;

use super::service::{self, CjProductsQuery, SearchQuery};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/request", post(submit_request))
        .route("/requests", get(list_requests))
        .route("/cj/products", get(list_cj_products))
        .route("/cj/categories", get(cj_categories))
        .route("/cj/warehouses", get(cj_warehouses))
        .route("/cj/account", get(cj_account))
        .route("/cj/product/{pid}", get(cj_product_details))
        .route("/search", get(search_supplier_catalog))
        .route("/product/{pid}", get(cj_product_details))
}

async fn submit_request(
    State(state): State<AppState>,
    _admin: AuthAdmin,
    ApiJson(payload): ApiJson<CreateSourcingQueryInput>,
) -> Result<(StatusCode, Json<Value>), ApiError> {
    let (request, supplier_response) = service::submit_sourcing_request(&state, payload).await?;

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "success": true,
            "message": "Sourcing request submitted successfully to CJ procurement agents",
            "data": {
                "request": request,
                "supplierResponse": supplier_response,
            },
        })),
    ))
}

async fn list_requests(
    State(state): State<AppState>,
    _admin: AuthAdmin,
) -> Result<Json<Value>, ApiError> {
    let requests = service::list_sourcing_requests(state.db()?).await?;
    Ok(Json(json!({ "success": true, "data": requests })))
}

async fn list_cj_products(
    State(state): State<AppState>,
    query: Result<Query<CjProductsQuery>, QueryRejection>,
) -> Result<Json<Value>, ApiError> {
    let Query(query) = query.map_err(|rejection| ApiError::bad(rejection.body_text()))?;
    let data = service::list_cj_products(&state, &query).await;
    Ok(Json(json!({ "success": true, "data": data })))
}

async fn cj_categories(State(state): State<AppState>) -> Json<Value> {
    let data = service::list_cj_categories(&state).await;
    Json(json!({ "success": true, "data": data }))
}

async fn cj_warehouses(State(state): State<AppState>) -> Json<Value> {
    let data = service::list_cj_warehouses(&state).await;
    Json(json!({ "success": true, "data": data }))
}

async fn cj_account(State(state): State<AppState>) -> Result<Json<Value>, ApiError> {
    let data = service::cj_account_info(&state).await?;
    Ok(Json(json!({ "success": true, "data": data })))
}

async fn search_supplier_catalog(
    State(state): State<AppState>,
    query: Result<Query<SearchQuery>, QueryRejection>,
) -> Result<Json<Value>, ApiError> {
    let Query(query) = query.map_err(|rejection| ApiError::bad(rejection.body_text()))?;

    let data = service::search_supplier_catalog(
        &state,
        query.keyword.as_deref(),
        query.page.as_deref(),
        query.page_size.as_deref(),
    )
    .await?;

    Ok(Json(json!({ "success": true, "data": data })))
}

async fn cj_product_details(
    State(state): State<AppState>,
    Path(pid): Path<String>,
) -> Result<Json<Value>, ApiError> {
    match service::get_supplier_product_details(&state, &pid).await? {
        Some(details) => Ok(Json(json!({ "success": true, "data": details }))),
        None => Err(ApiError::not_found("CJ Product not found")),
    }
}
