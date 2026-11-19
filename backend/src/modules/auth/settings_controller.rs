//! Port of `server/controllers/auth/settings.controller.ts`.

use axum::body::Bytes;
use axum::extract::State;
use axum::response::Response;
use serde_json::Value;

use crate::error::ApiError;
use crate::middleware::auth::SuperAdmin;
use crate::modules::AppState;
use crate::validators::auth::validate_settings_overrides;

use super::success;

// GET /settings (public)
pub async fn get_settings(State(state): State<AppState>) -> Result<Response, ApiError> {
    let settings = state.current_settings().await;
    Ok(success(serde_json::to_value(settings)?))
}

// PUT /settings (superadmin only)
pub async fn update_settings(
    State(state): State<AppState>,
    SuperAdmin(claims): SuperAdmin,
    body: Bytes,
) -> Result<Response, ApiError> {
    // `express.json()` leaves `req.body` as `{}` when the payload is empty.
    let parsed: Value = if body.is_empty() {
        Value::Object(Default::default())
    } else {
        serde_json::from_slice(&body).map_err(|error| ApiError::bad(error.to_string()))?
    };

    let overrides = validate_settings_overrides(&parsed)?;
    if overrides.is_empty() {
        return Err(ApiError::bad("No settings provided"));
    }

    let pool = state.db()?;
    let settings = state
        .settings
        .update(pool, &state.config, &overrides)
        .await?;

    tracing::info!(
        by = %claims.email,
        count = overrides.len(),
        "Dynamic settings changed via API"
    );

    Ok(success(serde_json::to_value(settings)?))
}
