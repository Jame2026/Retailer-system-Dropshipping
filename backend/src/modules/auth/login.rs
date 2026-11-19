//! Port of `server/controllers/auth/login.controller.ts`, including the Google
//! sign-in branch that delegates to `google.service.ts`.

use std::time::Duration;

use axum::extract::State;
use axum::response::Response;
use serde_json::json;

use crate::error::ApiError;
use crate::json::ApiJson;
use crate::middleware::rate_limit::login_key;
use crate::modules::AppState;
use crate::utils::totp::{generate_totp_secret, otpauth_uri};
use crate::validators::auth::{GoogleLoginInput, LoginInput, VerifyOtpInput};

use super::admin::{AdminService, AdminUserRow};
use super::google;
use super::ip::ClientIp;
use super::settings::AppSettings;
use super::success;
use super::token::{sign_access_token, sign_purpose_token, verify_purpose_token, TokenPurpose};

const GENERIC_LOGIN_ERROR: &str = "Invalid email or password";

// ---------------------------------------------------------------------------
// POST /login
// ---------------------------------------------------------------------------

pub async fn login(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    ApiJson(input): ApiJson<LoginInput>,
) -> Result<Response, ApiError> {
    let settings = state.current_settings().await;
    let window = Duration::from_secs(settings.rate_limit_login_window_sec);
    let key = login_key(&ip, &input.email);

    state
        .limiter
        .peek("login", &key, window, settings.rate_limit_login_max)?;

    let result = login_inner(&state, input, settings).await;
    if result.is_err() {
        // `skipSuccessfulRequests`: only failures consume a slot.
        state.limiter.record("login", &key, window);
    }
    result
}

async fn login_inner(
    state: &AppState,
    input: LoginInput,
    settings: AppSettings,
) -> Result<Response, ApiError> {
    let input = input.validate()?;
    let pool = state.db()?;

    let Some(user) = AdminService::find_admin_user(pool, &input.email).await? else {
        return Err(ApiError::unauthorized(GENERIC_LOGIN_ERROR));
    };
    if !user.is_active {
        return Err(ApiError::unauthorized(GENERIC_LOGIN_ERROR));
    }

    if !bcrypt::verify(&input.password, &user.password_hash).unwrap_or(false) {
        return Err(ApiError::unauthorized(GENERIC_LOGIN_ERROR));
    }

    let profile = user.to_profile();

    if !settings.auth_require_otp {
        state.admin.mark_logged_in(pool, &user.id).await?;
        let token = sign_access_token(&state.config, &profile)?;
        return Ok(success(json!({
            "status": "authenticated",
            "token": token,
            "user": serde_json::to_value(&profile)?,
        })));
    }

    if user.totp_enabled && user.totp_secret.is_some() {
        let otp_session = sign_purpose_token(
            &state.config,
            &user.id,
            &user.email,
            TokenPurpose::Otp,
            settings.auth_otp_session_ttl_minutes,
        )?;
        return Ok(success(json!({
            "status": "otp_required",
            "otpSession": otp_session,
            "user": serde_json::to_value(&profile)?,
        })));
    }

    let secret = match user.totp_secret.clone() {
        Some(secret) => secret,
        None => {
            let secret = generate_totp_secret();
            sqlx::query(
                r#"UPDATE "AdminUser" SET "totpSecret" = $1, "updatedAt" = NOW() WHERE id = $2"#,
            )
            .bind(&secret)
            .bind(&user.id)
            .execute(pool)
            .await?;
            secret
        }
    };

    let setup_token = sign_purpose_token(
        &state.config,
        &user.id,
        &user.email,
        TokenPurpose::TwoFactorSetup,
        15,
    )?;
    let otpauth_uri = otpauth_uri(
        &secret,
        &user.email,
        &state.config.otp.issuer,
        settings.auth_otp_step_seconds as u64,
        settings.auth_otp_length,
    );

    Ok(success(json!({
        "status": "2fa_setup_required",
        "setupToken": setup_token,
        "secret": secret,
        "otpauthUri": otpauth_uri,
        "user": serde_json::to_value(&profile)?,
    })))
}

// ---------------------------------------------------------------------------
// POST /verify-otp
// ---------------------------------------------------------------------------

pub async fn verify_otp(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    ApiJson(input): ApiJson<VerifyOtpInput>,
) -> Result<Response, ApiError> {
    let settings = state.current_settings().await;
    let window = Duration::from_secs(settings.rate_limit_otp_window_sec);

    state
        .limiter
        .peek("otp", &ip, window, settings.rate_limit_otp_max)?;

    let result = verify_otp_inner(&state, input).await;
    if result.is_err() {
        state.limiter.record("otp", &ip, window);
    }
    result
}

async fn verify_otp_inner(state: &AppState, input: VerifyOtpInput) -> Result<Response, ApiError> {
    let input = input.validate()?;

    let Some(payload) = verify_purpose_token(&state.config, &input.otp_session, TokenPurpose::Otp)
    else {
        return Err(ApiError::unauthorized(
            "Invalid or expired OTP session. Please log in again.",
        ));
    };

    let pool = state.db()?;
    let Some(user) = AdminService::get_active_user(pool, &payload.admin_id).await? else {
        return Err(ApiError::unauthorized("Account unavailable"));
    };

    if !AdminService::verify_otp_code(pool, &state.config, &state.settings, &user, &input.otp).await
    {
        return Err(ApiError::unauthorized(
            "Invalid OTP code. Check your authenticator app and try again.",
        ));
    }

    state.admin.mark_logged_in(pool, &user.id).await?;

    let profile = user.to_profile();
    let token = sign_access_token(&state.config, &profile)?;

    Ok(success(json!({
        "token": token,
        "user": serde_json::to_value(&profile)?,
    })))
}

// ---------------------------------------------------------------------------
// POST /google
// ---------------------------------------------------------------------------

pub async fn google_login(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    ApiJson(input): ApiJson<GoogleLoginInput>,
) -> Result<Response, ApiError> {
    let settings = state.current_settings().await;
    let window = Duration::from_secs(settings.rate_limit_login_window_sec);
    // The login limiter suffixes the raw body email; Google posts no email.
    let key = login_key(&ip, "");

    state
        .limiter
        .peek("login", &key, window, settings.rate_limit_login_max)?;

    let result = google_login_inner(&state, input).await;
    if result.is_err() {
        state.limiter.record("login", &key, window);
    }
    result
}

async fn google_login_inner(
    state: &AppState,
    input: GoogleLoginInput,
) -> Result<Response, ApiError> {
    let input = input.validate()?;

    if state.config.google_client_id.is_empty() {
        return Err(ApiError::ServiceUnavailable(
            "Google sign-in is not configured on this server".to_string(),
        ));
    }

    let Some(google_profile) =
        google::verify_google_id_token(&input.credential, &state.config.google_client_id).await
    else {
        return Err(ApiError::unauthorized(
            "Google sign-in could not be verified",
        ));
    };

    let pool = state.db()?;

    let existing = AdminService::find_admin_user(pool, &google_profile.email).await?;
    if existing.as_ref().is_some_and(|user| !user.is_active) {
        return Err(ApiError::unauthorized(GENERIC_LOGIN_ERROR));
    }

    let mut user = match existing {
        Some(user) => user,
        None => {
            // `bcrypt.hash(randomBytes(32).toString("hex"), 10)`.
            let random = {
                use rand::RngCore;
                let mut bytes = [0u8; 32];
                rand::thread_rng().fill_bytes(&mut bytes);
                hex::encode(bytes)
            };
            let password_hash = bcrypt::hash(random, 10)?;
            let id = uuid::Uuid::new_v4().to_string();

            sqlx::query_as::<_, AdminUserRow>(
                r#"INSERT INTO "AdminUser"
                   (id, email, "passwordHash", name, role, "isActive", "totpEnabled", "avatarUrl", "updatedAt")
                   VALUES ($1, $2, $3, $4, 'operator', true, false, $5, NOW())
                   RETURNING *"#,
            )
            .bind(&id)
            .bind(&google_profile.email)
            .bind(&password_hash)
            .bind(&google_profile.name)
            .bind(&google_profile.picture)
            .fetch_one(pool)
            .await?
        }
    };

    if user.avatar_url.is_none() {
        if let Some(picture) = google_profile.picture.as_deref() {
            user = sqlx::query_as::<_, AdminUserRow>(
                r#"UPDATE "AdminUser" SET "avatarUrl" = $1, "updatedAt" = NOW()
                   WHERE id = $2 RETURNING *"#,
            )
            .bind(picture)
            .bind(&user.id)
            .fetch_one(pool)
            .await?;
        }
    }

    state.admin.mark_logged_in(pool, &user.id).await?;

    let profile = user.to_profile();
    let token = sign_access_token(&state.config, &profile)?;

    Ok(success(json!({
        "status": "authenticated",
        "token": token,
        "user": serde_json::to_value(&profile)?,
    })))
}
