//! Port of the legacy `register` / `listUsers` handlers in
//! `server/controllers/auth.controller.ts`.
//!
//! These predate the `{ success, data }` controllers and keep their original
//! top-level response shape (`token`, `user`, `users`).

use std::time::Duration;

use axum::body::Bytes;
use axum::extract::State;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use chrono::{DateTime, Utc};
use serde_json::{json, Value};
use sqlx::FromRow;

use crate::error::ApiError;
use crate::middleware::auth::AuthAdmin;
use crate::middleware::rate_limit::login_key;
use crate::modules::AppState;
use crate::validators::auth::parse_register_input;

use super::ip::ClientIp;
use super::timestamp_json;
use super::token::{sign_access_token, AdminProfile};

#[derive(Debug, FromRow)]
struct AdminUserListRow {
    id: String,
    email: String,
    name: String,
    role: String,
    #[sqlx(rename = "isActive")]
    is_active: bool,
    #[sqlx(rename = "lastLoginAt")]
    last_login_at: Option<DateTime<Utc>>,
    #[sqlx(rename = "createdAt")]
    created_at: DateTime<Utc>,
}

// ---------------------------------------------------------------------------
// POST /register
// ---------------------------------------------------------------------------

pub async fn register(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    body: Bytes,
) -> Result<Response, ApiError> {
    let parsed: Value = if body.is_empty() {
        Value::Object(Default::default())
    } else {
        serde_json::from_slice(&body).map_err(|error| ApiError::bad(error.to_string()))?
    };

    let settings = state.current_settings().await;
    let window = Duration::from_secs(settings.rate_limit_login_window_sec);
    let email = parsed.get("email").and_then(Value::as_str).unwrap_or("");
    let key = login_key(&ip, email);

    state
        .limiter
        .peek("login", &key, window, settings.rate_limit_login_max)?;

    let result = register_inner(&state, &parsed).await;
    if result.is_err() {
        state.limiter.record("login", &key, window);
    }
    result
}

async fn register_inner(state: &AppState, body: &Value) -> Result<Response, ApiError> {
    let input = parse_register_input(body)?;
    let pool = state.db()?;

    let existing =
        sqlx::query_scalar::<_, String>(r#"SELECT id FROM "AdminUser" WHERE email = $1 LIMIT 1"#)
            .bind(&input.email)
            .fetch_optional(pool)
            .await?;
    if existing.is_some() {
        return Err(ApiError::conflict(
            "An account with this email already exists in the database",
        ));
    }

    let password_hash = bcrypt::hash(&input.password, 10)?;
    let id = uuid::Uuid::new_v4().to_string();

    let (id, email, name, role) = sqlx::query_as::<_, (String, String, String, String)>(
        r#"INSERT INTO "AdminUser"
           (id, email, "passwordHash", name, role, "isActive", "totpEnabled", "updatedAt")
           VALUES ($1, $2, $3, $4, $5, true, false, NOW())
           RETURNING id, email, name, role"#,
    )
    .bind(&id)
    .bind(&input.email)
    .bind(&password_hash)
    .bind(&input.name)
    .bind(&input.role)
    .fetch_one(pool)
    .await?;

    let profile = AdminProfile {
        id: id.clone(),
        email: email.clone(),
        name: name.clone(),
        role: role.clone(),
        avatar_url: None,
    };
    let token = sign_access_token(&state.config, &profile)?;

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "success": true,
            "token": token,
            "user": {
                "id": id,
                "email": email,
                "name": name,
                "role": role,
            },
        })),
    )
        .into_response())
}

// ---------------------------------------------------------------------------
// GET /users
// ---------------------------------------------------------------------------

pub async fn list_users(
    State(state): State<AppState>,
    AuthAdmin(_claims): AuthAdmin,
) -> Result<Response, ApiError> {
    let pool = state.db()?;

    let rows = sqlx::query_as::<_, AdminUserListRow>(
        r#"SELECT id, email, name, role, "isActive", "lastLoginAt", "createdAt"
           FROM "AdminUser" ORDER BY "createdAt" DESC"#,
    )
    .fetch_all(pool)
    .await?;

    let users: Vec<Value> = rows
        .iter()
        .map(|row| {
            json!({
                "id": &row.id,
                "email": &row.email,
                "name": &row.name,
                "role": &row.role,
                "isActive": row.is_active,
                "lastLoginAt": timestamp_json(row.last_login_at.as_ref()),
                "createdAt": timestamp_json(Some(&row.created_at)),
            })
        })
        .collect();

    Ok(Json(json!({ "success": true, "users": users })).into_response())
}
