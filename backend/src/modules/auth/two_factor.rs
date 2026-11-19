//! Port of `server/controllers/auth/twoFactor.controller.ts`.

use std::time::Duration;

use axum::extract::State;
use axum::response::Response;
use serde_json::json;
use sqlx::PgPool;

use crate::error::ApiError;
use crate::json::ApiJson;
use crate::middleware::auth::AuthAdmin;
use crate::middleware::rate_limit::login_key;
use crate::modules::AppState;
use crate::utils::totp::{generate_totp_secret, otpauth_uri};
use crate::validators::auth::{Disable2faInput, Enable2faInput, Reset2faInput, Setup2faInput};

use super::admin::{AdminService, AdminUserRow};
use super::ip::ClientIp;
use super::token::{sign_access_token, sign_purpose_token, verify_purpose_token, TokenPurpose};
use super::{success, success_message};

const ALREADY_ENABLED: &str = "Two-factor authentication is already enabled";
const INVALID_SETUP: &str = "Invalid or expired setup session";

async fn find_user(pool: &PgPool, id: &str) -> Result<Option<AdminUserRow>, ApiError> {
    Ok(
        sqlx::query_as::<_, AdminUserRow>(r#"SELECT * FROM "AdminUser" WHERE id = $1 LIMIT 1"#)
            .bind(id)
            .fetch_optional(pool)
            .await?,
    )
}

async fn store_secret(pool: &PgPool, user_id: &str, secret: &str) -> Result<(), ApiError> {
    sqlx::query(r#"UPDATE "AdminUser" SET "totpSecret" = $1, "updatedAt" = NOW() WHERE id = $2"#)
        .bind(secret)
        .bind(user_id)
        .execute(pool)
        .await?;
    Ok(())
}

async fn clear_secret(pool: &PgPool, user_id: &str) -> Result<(), ApiError> {
    sqlx::query(
        r#"UPDATE "AdminUser"
           SET "totpEnabled" = false, "totpSecret" = NULL, "updatedAt" = NOW()
           WHERE id = $1"#,
    )
    .bind(user_id)
    .execute(pool)
    .await?;
    Ok(())
}

// ---------------------------------------------------------------------------
// POST /2fa/setup
// ---------------------------------------------------------------------------

pub async fn setup_2fa(
    State(state): State<AppState>,
    ApiJson(input): ApiJson<Setup2faInput>,
) -> Result<Response, ApiError> {
    let input = input.validate()?;

    let Some(payload) = verify_purpose_token(
        &state.config,
        &input.setup_token,
        TokenPurpose::TwoFactorSetup,
    ) else {
        return Err(ApiError::unauthorized(INVALID_SETUP));
    };

    let pool = state.db()?;
    let Some(user) = AdminService::get_active_user(pool, &payload.admin_id).await? else {
        return Err(ApiError::unauthorized("Account unavailable"));
    };
    if user.totp_enabled {
        return Err(ApiError::conflict(ALREADY_ENABLED));
    }

    let settings = state.current_settings().await;
    let secret = generate_totp_secret();
    store_secret(pool, &user.id, &secret).await?;

    let otpauth_uri = otpauth_uri(
        &secret,
        &user.email,
        &state.config.otp.issuer,
        settings.auth_otp_step_seconds as u64,
        settings.auth_otp_length,
    );

    Ok(success(json!({
        "secret": secret,
        "otpauthUri": otpauth_uri,
    })))
}

// ---------------------------------------------------------------------------
// POST /2fa/enable
// ---------------------------------------------------------------------------

pub async fn enable_2fa(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    ApiJson(input): ApiJson<Enable2faInput>,
) -> Result<Response, ApiError> {
    let settings = state.current_settings().await;
    let window = Duration::from_secs(settings.rate_limit_otp_window_sec);
    state
        .limiter
        .peek("otp", &ip, window, settings.rate_limit_otp_max)?;

    let result = enable_2fa_inner(&state, input).await;
    if result.is_err() {
        state.limiter.record("otp", &ip, window);
    }
    result
}

async fn enable_2fa_inner(state: &AppState, input: Enable2faInput) -> Result<Response, ApiError> {
    let input = input.validate()?;

    let Some(payload) = verify_purpose_token(
        &state.config,
        &input.setup_token,
        TokenPurpose::TwoFactorSetup,
    ) else {
        return Err(ApiError::unauthorized(INVALID_SETUP));
    };

    let pool = state.db()?;
    let Some(user) = AdminService::get_active_user(pool, &payload.admin_id).await? else {
        return Err(ApiError::unauthorized("Account unavailable"));
    };
    if user.totp_enabled {
        return Err(ApiError::conflict(ALREADY_ENABLED));
    }

    if !AdminService::verify_otp_code(pool, &state.config, &state.settings, &user, &input.otp).await
    {
        return Err(ApiError::unauthorized(
            "Invalid OTP code. Check your authenticator app and try again.",
        ));
    }

    sqlx::query(
        r#"UPDATE "AdminUser"
           SET "totpEnabled" = true, "lastLoginAt" = NOW(), "updatedAt" = NOW()
           WHERE id = $1"#,
    )
    .bind(&user.id)
    .execute(pool)
    .await?;
    state.admin.invalidate_profile_cache(&user.id);

    let profile = user.to_profile();
    let token = sign_access_token(&state.config, &profile)?;

    Ok(success(json!({
        "token": token,
        "user": serde_json::to_value(&profile)?,
    })))
}

// ---------------------------------------------------------------------------
// POST /2fa/disable
// ---------------------------------------------------------------------------

pub async fn disable_2fa(
    State(state): State<AppState>,
    AuthAdmin(claims): AuthAdmin,
    ClientIp(ip): ClientIp,
    ApiJson(input): ApiJson<Disable2faInput>,
) -> Result<Response, ApiError> {
    let settings = state.current_settings().await;
    let window = Duration::from_secs(settings.rate_limit_otp_window_sec);
    state
        .limiter
        .peek("otp", &ip, window, settings.rate_limit_otp_max)?;

    let result = disable_2fa_inner(&state, claims.admin_id, input).await;
    if result.is_err() {
        state.limiter.record("otp", &ip, window);
    }
    result
}

async fn disable_2fa_inner(
    state: &AppState,
    admin_id: String,
    input: Disable2faInput,
) -> Result<Response, ApiError> {
    let input = input.validate()?;
    let pool = state.db()?;

    let Some(user) = find_user(pool, &admin_id).await? else {
        return Err(ApiError::not_found("Account not found"));
    };

    if !AdminService::verify_otp_code(pool, &state.config, &state.settings, &user, &input.otp).await
    {
        return Err(ApiError::unauthorized("Invalid OTP code"));
    }

    clear_secret(pool, &user.id).await?;
    state.admin.invalidate_profile_cache(&user.id);

    Ok(success_message("Two-factor authentication disabled"))
}

// ---------------------------------------------------------------------------
// POST /2fa/reset
// ---------------------------------------------------------------------------

pub async fn reset_2fa(
    State(state): State<AppState>,
    AuthAdmin(claims): AuthAdmin,
    ClientIp(ip): ClientIp,
    ApiJson(input): ApiJson<Reset2faInput>,
) -> Result<Response, ApiError> {
    let settings = state.current_settings().await;
    let window = Duration::from_secs(settings.rate_limit_login_window_sec);
    let key = login_key(&ip, &claims.email);
    state
        .limiter
        .peek("password", &key, window, settings.rate_limit_login_max)?;

    let result = reset_2fa_inner(&state, claims.admin_id, input).await;
    if result.is_err() {
        state.limiter.record("password", &key, window);
    }
    result
}

async fn reset_2fa_inner(
    state: &AppState,
    admin_id: String,
    input: Reset2faInput,
) -> Result<Response, ApiError> {
    let input = input.validate()?;
    let pool = state.db()?;

    let Some(user) = find_user(pool, &admin_id).await? else {
        return Err(ApiError::not_found("Account not found"));
    };
    if !user.is_active {
        return Err(ApiError::not_found("Account not found"));
    }

    if !bcrypt::verify(&input.password, &user.password_hash).unwrap_or(false) {
        return Err(ApiError::unauthorized("Password is incorrect"));
    }

    if !user.totp_enabled && user.totp_secret.is_none() {
        return Err(ApiError::bad("Two-factor authentication is not configured"));
    }

    clear_secret(pool, &user.id).await?;
    state.admin.invalidate_profile_cache(&user.id);

    Ok(success_message(
        "Two-factor authentication reset. Set it up again at your next login.",
    ))
}

// ---------------------------------------------------------------------------
// POST /2fa/initiate
// ---------------------------------------------------------------------------

pub async fn initiate_setup(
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
    if user.totp_enabled {
        return Err(ApiError::conflict(ALREADY_ENABLED));
    }

    let setup_token = sign_purpose_token(
        &state.config,
        &user.id,
        &user.email,
        TokenPurpose::TwoFactorSetup,
        15,
    )?;

    let settings = state.current_settings().await;
    let secret = generate_totp_secret();
    store_secret(pool, &user.id, &secret).await?;

    let otpauth_uri = otpauth_uri(
        &secret,
        &user.email,
        &state.config.otp.issuer,
        settings.auth_otp_step_seconds as u64,
        settings.auth_otp_length,
    );

    Ok(success(json!({
        "setupToken": setup_token,
        "secret": secret,
        "otpauthUri": otpauth_uri,
    })))
}
