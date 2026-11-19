//! `/api/coupons/*` routes. Ported from `server/routes/api/coupon.routes.ts`.
//!
//! The Node router has no auth middleware; keep it public.

use axum::extract::rejection::QueryRejection;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::response::IntoResponse;
use axum::routing::get;
use axum::{Json, Router};
use serde::Deserialize;
use serde_json::{json, Value};

use crate::error::ApiError;
use crate::json::ApiJson;
use crate::modules::AppState;

use super::service;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/", get(index).post(store))
        .route("/{id}", get(show).put(update).delete(destroy))
}

#[derive(Debug, Deserialize)]
pub struct ListQuery {
    pub page: Option<String>,
    pub limit: Option<String>,
}

async fn index(
    State(state): State<AppState>,
    query: Result<Query<ListQuery>, QueryRejection>,
) -> Result<Json<Value>, ApiError> {
    let Query(query) = query.map_err(|rejection| ApiError::bad(rejection.body_text()))?;
    let page = number_or(query.page.as_deref(), 1.0) as i64;
    let limit = number_or(query.limit.as_deref(), 20.0) as i64;

    let data = service::get_all(state.db()?, page, limit).await?;

    Ok(Json(json!({ "success": true, "data": data })))
}

async fn show(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<Json<Value>, ApiError> {
    let data = service::get_by_id(state.db()?, &id)
        .await?
        .ok_or_else(|| ApiError::not_found("Coupon not found"))?;

    Ok(Json(json!({ "success": true, "data": data })))
}

async fn store(
    State(state): State<AppState>,
    ApiJson(body): ApiJson<Value>,
) -> Result<impl IntoResponse, ApiError> {
    let data = service::create(state.db()?, &body).await?;

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "success": true,
            "message": "Coupon created successfully",
            "data": data,
        })),
    ))
}

async fn update(
    State(state): State<AppState>,
    Path(id): Path<String>,
    ApiJson(body): ApiJson<Value>,
) -> Result<Json<Value>, ApiError> {
    let data = service::update(state.db()?, &id, &body).await?;

    Ok(Json(json!({
        "success": true,
        "message": "Coupon updated successfully",
        "data": data,
    })))
}

async fn destroy(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<Json<Value>, ApiError> {
    service::delete(state.db()?, &id).await?;

    Ok(Json(json!({
        "success": true,
        "message": "Coupon deleted successfully",
    })))
}

/// `Number(req.query.x) || default` — non-numeric/zero/empty strings fall back.
pub fn number_or(raw: Option<&str>, default: f64) -> f64 {
    let Some(text) = raw else {
        return default;
    };

    let text = text.trim();
    let parsed = if text.is_empty() {
        0.0
    } else {
        text.parse::<f64>().unwrap_or(f64::NAN)
    };

    if parsed == 0.0 || parsed.is_nan() {
        default
    } else {
        parsed
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn query_number_matches_node_fallbacks() {
        assert_eq!(number_or(None, 1.0), 1.0);
        assert_eq!(number_or(Some("3"), 1.0), 3.0);
        assert_eq!(number_or(Some(" 4 "), 1.0), 4.0);
        assert_eq!(number_or(Some("0"), 20.0), 20.0);
        assert_eq!(number_or(Some("abc"), 20.0), 20.0);
        assert_eq!(number_or(Some(""), 20.0), 20.0);
        assert_eq!(number_or(Some("-2"), 1.0), -2.0);
    }
}
