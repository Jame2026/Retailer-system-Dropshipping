//! Admin authentication.
//!
//! Ported: `token.service.ts`, `admin.service.ts`, `settings.service.ts`,
//! `google.service.ts` and the `login`, `twoFactor`, `account`, `settings`
//! controllers behind `/api/auth/*`.
//!
//! JWT claims must stay `{ adminId, email, role, purpose }` with
//! `purpose == "access"` so tokens remain interchangeable with the Node server
//! during dual-run. Rate limits: login 8/15m per IP+email, OTP 6/15m per IP.

use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde_json::{json, Value};

pub mod account;
pub mod admin;
pub mod google;
pub mod ip;
pub mod login;
pub mod routes;
pub mod settings;
pub mod settings_controller;
pub mod token;
pub mod two_factor;
pub mod users;

pub use routes::router;

/// `res.status(200).json({ success: true, data })`.
pub(crate) fn success(data: Value) -> Response {
    (
        StatusCode::OK,
        Json(json!({ "success": true, "data": data })),
    )
        .into_response()
}

/// `res.json({ success: true, message })`.
pub(crate) fn success_message(message: impl Into<String>) -> Response {
    Json(json!({ "success": true, "message": message.into() })).into_response()
}

/// Prisma serialises `DateTime` through `Date#toJSON`, i.e. ISO-8601 with
/// milliseconds and a trailing `Z`. chrono's default serde emits `+00:00`, so
/// responses format timestamps explicitly to stay byte-compatible.
pub(crate) fn timestamp_json(value: Option<&chrono::DateTime<chrono::Utc>>) -> Value {
    match value {
        Some(timestamp) => {
            Value::String(timestamp.to_rfc3339_opts(chrono::SecondsFormat::Millis, true))
        }
        None => Value::Null,
    }
}
