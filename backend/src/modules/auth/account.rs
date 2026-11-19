//! Port of `server/controllers/auth/account.controller.ts`.

use std::time::Duration;

use axum::extract::State;
use axum::response::Response;
use serde_json::{json, Value};
use sqlx::PgPool;

use crate::error::ApiError;
use crate::json::ApiJson;
use crate::middleware::auth::AuthAdmin;
use crate::middleware::rate_limit::login_key;
use crate::modules::AppState;
use crate::validators::auth::{ChangePasswordInput, UpdateAvatarInput, UpdateProfileInput};

use super::admin::{AdminUserRow, CachedAdminProfile};
use super::ip::ClientIp;
use super::{success, success_message, timestamp_json};

async fn find_user(pool: &PgPool, id: &str) -> Result<Option<AdminUserRow>, ApiError> {
    Ok(
        sqlx::query_as::<_, AdminUserRow>(r#"SELECT * FROM "AdminUser" WHERE id = $1 LIMIT 1"#)
            .bind(id)
            .fetch_optional(pool)
            .await?,
    )
}

/// `publicProfile`: drops `isActive`, keeps the rest of the cached profile.
fn public_profile(profile: &CachedAdminProfile) -> Value {
    json!({
        "id": &profile.profile.id,
        "email": &profile.profile.email,
        "name": &profile.profile.name,
        "role": &profile.profile.role,
        "avatarUrl": &profile.profile.avatar_url,
        "twoFactorEnabled": profile.two_factor_enabled,
        "lastLoginAt": timestamp_json(profile.last_login_at.as_ref()),
    })
}

// ---------------------------------------------------------------------------
// GET /me
// ---------------------------------------------------------------------------

pub async fn me(
    State(state): State<AppState>,
    AuthAdmin(claims): AuthAdmin,
) -> Result<Response, ApiError> {
    let pool = state.db()?;
    let cached = state
        .admin
        .get_cached_profile(pool, &claims.admin_id)
        .await?;

    match cached {
        Some(profile) if profile.is_active => Ok(success(public_profile(&profile))),
        _ => {
            state.admin.invalidate_profile_cache(&claims.admin_id);
            Err(ApiError::not_found("Account not found"))
        }
    }
}

// ---------------------------------------------------------------------------
// PUT /profile
// ---------------------------------------------------------------------------

pub async fn update_profile(
    State(state): State<AppState>,
    AuthAdmin(claims): AuthAdmin,
    ApiJson(input): ApiJson<UpdateProfileInput>,
) -> Result<Response, ApiError> {
    let input = input.validate()?;
    let pool = state.db()?;

    let Some(user) = find_user(pool, &claims.admin_id).await? else {
        return Err(ApiError::not_found("Account not found"));
    };
    if !user.is_active {
        return Err(ApiError::not_found("Account not found"));
    }

    sqlx::query(r#"UPDATE "AdminUser" SET name = $1, "updatedAt" = NOW() WHERE id = $2"#)
        .bind(&input.name)
        .bind(&user.id)
        .execute(pool)
        .await?;
    state.admin.invalidate_profile_cache(&user.id);

    let data = match state.admin.get_cached_profile(pool, &user.id).await? {
        Some(profile) => public_profile(&profile),
        None => Value::Null,
    };
    Ok(success(data))
}

// ---------------------------------------------------------------------------
// PUT /avatar
// ---------------------------------------------------------------------------

pub async fn update_avatar(
    State(state): State<AppState>,
    AuthAdmin(claims): AuthAdmin,
    ApiJson(input): ApiJson<UpdateAvatarInput>,
) -> Result<Response, ApiError> {
    let input = input.validate()?;
    let pool = state.db()?;

    let Some(user) = find_user(pool, &claims.admin_id).await? else {
        return Err(ApiError::not_found("Account not found"));
    };
    if !user.is_active {
        return Err(ApiError::not_found("Account not found"));
    }

    sqlx::query(r#"UPDATE "AdminUser" SET "avatarUrl" = $1, "updatedAt" = NOW() WHERE id = $2"#)
        .bind(&input.avatar_url)
        .bind(&user.id)
        .execute(pool)
        .await?;
    state.admin.invalidate_profile_cache(&user.id);

    let data = match state.admin.get_cached_profile(pool, &user.id).await? {
        Some(profile) => public_profile(&profile),
        None => Value::Null,
    };
    Ok(success(data))
}

// ---------------------------------------------------------------------------
// DELETE /avatar
// ---------------------------------------------------------------------------

pub async fn delete_avatar(
    State(state): State<AppState>,
    AuthAdmin(claims): AuthAdmin,
) -> Result<Response, ApiError> {
    let pool = state.db()?;

    let Some(user) = find_user(pool, &claims.admin_id).await? else {
        return Err(ApiError::not_found("Account not found"));
    };
    if !user.is_active {
        return Err(ApiError::not_found("Account not found"));
    }
    if user.avatar_url.is_none() {
        return Err(ApiError::bad("No profile picture to remove"));
    }

    sqlx::query(r#"UPDATE "AdminUser" SET "avatarUrl" = NULL, "updatedAt" = NOW() WHERE id = $1"#)
        .bind(&user.id)
        .execute(pool)
        .await?;
    state.admin.invalidate_profile_cache(&user.id);

    let data = match state.admin.get_cached_profile(pool, &user.id).await? {
        Some(profile) => public_profile(&profile),
        None => Value::Null,
    };
    Ok(success(data))
}

// ---------------------------------------------------------------------------
// POST /change-password
// ---------------------------------------------------------------------------

pub async fn change_password(
    State(state): State<AppState>,
    AuthAdmin(claims): AuthAdmin,
    ClientIp(ip): ClientIp,
    ApiJson(input): ApiJson<ChangePasswordInput>,
) -> Result<Response, ApiError> {
    let settings = state.current_settings().await;
    let window = Duration::from_secs(settings.rate_limit_login_window_sec);
    let key = login_key(&ip, &claims.email);
    state
        .limiter
        .peek("password", &key, window, settings.rate_limit_login_max)?;

    let result = change_password_inner(&state, claims.admin_id, input).await;
    if result.is_err() {
        state.limiter.record("password", &key, window);
    }
    result
}

async fn change_password_inner(
    state: &AppState,
    admin_id: String,
    input: ChangePasswordInput,
) -> Result<Response, ApiError> {
    let input = input.validate()?;
    let pool = state.db()?;

    let Some(user) = find_user(pool, &admin_id).await? else {
        return Err(ApiError::not_found("Account not found"));
    };
    if !user.is_active {
        return Err(ApiError::not_found("Account not found"));
    }

    if !bcrypt::verify(&input.current_password, &user.password_hash).unwrap_or(false) {
        return Err(ApiError::unauthorized("Current password is incorrect"));
    }

    let password_hash = bcrypt::hash(&input.new_password, 10)?;
    sqlx::query(r#"UPDATE "AdminUser" SET "passwordHash" = $1, "updatedAt" = NOW() WHERE id = $2"#)
        .bind(&password_hash)
        .bind(&user.id)
        .execute(pool)
        .await?;
    state.admin.invalidate_profile_cache(&user.id);

    Ok(success_message(
        "Password updated. Existing sessions stay valid until they expire.",
    ))
}
