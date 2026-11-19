//! `/api/shipping/*` routes. Ported from `server/routes/api/shipping.routes.ts`.

use axum::extract::State;
use axum::http::StatusCode;
use axum::response::IntoResponse;
use axum::routing::post;
use axum::{Json, Router};
use serde_json::json;

use crate::error::ApiError;
use crate::json::ApiJson;
use crate::modules::AppState;
use crate::validators::shipping::CalculateFreightInput;

use super::service;

pub fn router() -> Router<AppState> {
    Router::new().route("/calculate", post(calculate))
}

async fn calculate(
    State(state): State<AppState>,
    ApiJson(input): ApiJson<CalculateFreightInput>,
) -> Result<impl IntoResponse, ApiError> {
    let input = input.validate()?;
    let pool = state.db()?;

    let options = service::calculate(pool, &state.cj, &state.pricing, input).await?;

    Ok((
        StatusCode::OK,
        Json(json!({ "success": true, "data": options })),
    ))
}
