//! Port of `server/services/auth/token.service.ts`.
//!
//! Claim shape `{ adminId, email, role, purpose }` and `purpose == "access"`
//! must match the Node server exactly so tokens stay interchangeable.

use jsonwebtoken::{decode, encode, Algorithm, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};

use crate::config::AppConfig;
use crate::error::ApiError;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AdminProfile {
    pub id: String,
    pub email: String,
    pub name: String,
    pub role: String,
    #[serde(rename = "avatarUrl")]
    pub avatar_url: Option<String>,
}

/// `"7d"`, `"15m"`, `"30s"`, `"2h"`, `"1w"`.
pub fn duration_to_seconds(raw: &str) -> Option<i64> {
    let raw = raw.trim();
    if raw.is_empty() {
        return None;
    }

    let (digits, unit) = raw.split_at(raw.len() - 1);
    let value: i64 = match digits.parse() {
        Ok(value) => value,
        Err(_) => return raw.parse::<i64>().ok(),
    };

    let multiplier = match unit {
        "s" | "S" => 1,
        "m" | "M" => 60,
        "h" | "H" => 3600,
        "d" | "D" => 86_400,
        "w" | "W" => 604_800,
        _ => return raw.parse::<i64>().ok(),
    };

    Some(value * multiplier)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AccessClaims {
    #[serde(rename = "adminId")]
    pub admin_id: String,
    pub email: String,
    pub role: String,
    pub purpose: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PurposeClaims {
    #[serde(rename = "adminId")]
    pub admin_id: String,
    pub email: String,
    pub purpose: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TokenPurpose {
    Otp,
    TwoFactorSetup,
}

impl TokenPurpose {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Otp => "otp",
            Self::TwoFactorSetup => "2fa-setup",
        }
    }
}

fn encoding_key(config: &AppConfig) -> EncodingKey {
    EncodingKey::from_secret(config.jwt_secret.as_bytes())
}

fn decoding_key(config: &AppConfig) -> DecodingKey {
    DecodingKey::from_secret(config.jwt_secret.as_bytes())
}

pub fn sign_access_token(config: &AppConfig, profile: &AdminProfile) -> Result<String, ApiError> {
    let now = chrono::Utc::now().timestamp();
    let ttl = duration_to_seconds(&config.jwt_expires_in).unwrap_or(7 * 86_400);

    let claims = serde_json::json!({
        "adminId": profile.id,
        "email": profile.email,
        "role": profile.role,
        "purpose": "access",
        "iat": now,
        "exp": now + ttl,
    });

    Ok(encode(
        &Header::new(Algorithm::HS256),
        &claims,
        &encoding_key(config),
    )?)
}

pub fn sign_purpose_token(
    config: &AppConfig,
    user_id: &str,
    email: &str,
    purpose: TokenPurpose,
    ttl_minutes: i64,
) -> Result<String, ApiError> {
    let now = chrono::Utc::now().timestamp();
    let claims = serde_json::json!({
        "adminId": user_id,
        "email": email,
        "purpose": purpose.as_str(),
        "iat": now,
        "exp": now + ttl_minutes.max(1) * 60,
    });

    Ok(encode(
        &Header::new(Algorithm::HS256),
        &claims,
        &encoding_key(config),
    )?)
}

pub fn verify_access_token(config: &AppConfig, token: &str) -> Result<AccessClaims, ApiError> {
    let validation = Validation::new(Algorithm::HS256);
    let data = decode::<AccessClaims>(token, &decoding_key(config), &validation)
        .map_err(|_| ApiError::unauthorized("Invalid or expired authentication token"))?;

    if data.claims.purpose != "access" {
        return Err(ApiError::unauthorized(
            "Token is not an access token. Please log in again.",
        ));
    }

    Ok(data.claims)
}

/// Returns `None` for any invalid/expired/wrong-purpose token, like the Node helper.
pub fn verify_purpose_token(
    config: &AppConfig,
    token: &str,
    purpose: TokenPurpose,
) -> Option<PurposeClaims> {
    let validation = Validation::new(Algorithm::HS256);
    let data = decode::<PurposeClaims>(token, &decoding_key(config), &validation).ok()?;

    if data.claims.purpose != purpose.as_str() || data.claims.admin_id.is_empty() {
        return None;
    }

    Some(data.claims)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::{MemoryConfig, NodeEnv, OtpConfig, RateLimitConfig};
    use std::path::PathBuf;

    fn config() -> AppConfig {
        AppConfig {
            host: "127.0.0.1".into(),
            port: 4000,
            env: NodeEnv::Test,
            app_url: "http://localhost:4000".into(),
            database_url: "postgres://localhost/test".into(),
            direct_url: None,
            jwt_secret: "test-secret-value".into(),
            jwt_expires_in: "7d".into(),
            cj_api_email: None,
            cj_api_key: String::new(),
            cj_base_url: "https://example.invalid".into(),
            zendrop_api_key: None,
            zendrop_base_url: "https://example.invalid".into(),
            google_client_id: String::new(),
            google_client_secret: String::new(),
            hold_buffer_hours: 6.0,
            default_markup_multiplier: 2.5,
            default_shipping_buffer_usd: 3.0,
            otp: OtpConfig {
                issuer: "test".into(),
                length: 6,
                step_seconds: 30,
                window_steps: 1,
                session_ttl_minutes: 5,
                require_otp: true,
            },
            rate_limit: RateLimitConfig {
                api_window_sec: 900,
                api_max: 600,
                login_window_sec: 900,
                login_max: 8,
                otp_window_sec: 900,
                otp_max: 6,
            },
            memory: MemoryConfig {
                root: PathBuf::from("./memory"),
                db_path: PathBuf::from("./memory.db"),
                admin_token: None,
                max_body_bytes: 1024,
            },
        }
    }

    #[test]
    fn duration_parsing() {
        assert_eq!(duration_to_seconds("7d"), Some(604_800));
        assert_eq!(duration_to_seconds("15m"), Some(900));
        assert_eq!(duration_to_seconds("30s"), Some(30));
        assert_eq!(duration_to_seconds("3600"), Some(3600));
        assert_eq!(duration_to_seconds("bogus"), None);
    }

    #[test]
    fn access_token_round_trips() {
        let config = config();
        let profile = AdminProfile {
            id: "u1".into(),
            email: "admin@example.com".into(),
            name: "Admin".into(),
            role: "superadmin".into(),
            avatar_url: None,
        };

        let token = sign_access_token(&config, &profile).unwrap();
        let claims = verify_access_token(&config, &token).unwrap();

        assert_eq!(claims.admin_id, "u1");
        assert_eq!(claims.email, "admin@example.com");
        assert_eq!(claims.role, "superadmin");
        assert_eq!(claims.purpose, "access");
    }

    #[test]
    fn purpose_token_is_scoped() {
        let config = config();
        let token = sign_purpose_token(&config, "u1", "a@b.c", TokenPurpose::Otp, 5).unwrap();

        assert!(verify_purpose_token(&config, &token, TokenPurpose::Otp).is_some());
        assert!(verify_purpose_token(&config, &token, TokenPurpose::TwoFactorSetup).is_none());
    }

    #[test]
    fn purpose_token_is_not_an_access_token() {
        let config = config();
        let token = sign_purpose_token(&config, "u1", "a@b.c", TokenPurpose::Otp, 5).unwrap();
        assert!(verify_access_token(&config, &token).is_err());
    }

    #[test]
    fn tampered_token_is_rejected() {
        let config = config();
        let token = sign_purpose_token(&config, "u1", "a@b.c", TokenPurpose::Otp, 5).unwrap();
        let mut parts: Vec<String> = token.split('.').map(str::to_string).collect();
        parts[1].push('x');
        let tampered = parts.join(".");
        assert!(verify_purpose_token(&config, &tampered, TokenPurpose::Otp).is_none());
    }
}
