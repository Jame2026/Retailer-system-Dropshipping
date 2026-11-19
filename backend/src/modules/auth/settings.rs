//! Port of `server/services/settings.service.ts`.
//!
//! Dynamic settings live in the `AppSetting` table and override `.env` values
//! without a restart. Cached for 10 seconds, exactly like the Node service.

use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use serde_json::Value;
use sqlx::PgPool;

use crate::config::AppConfig;
use crate::error::ApiError;

const CACHE_TTL: Duration = Duration::from_secs(10);

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct AppSettings {
    #[serde(rename = "auth.otpLength")]
    pub auth_otp_length: u32,
    #[serde(rename = "auth.otpStepSeconds")]
    pub auth_otp_step_seconds: u32,
    #[serde(rename = "auth.otpWindowSteps")]
    pub auth_otp_window_steps: u32,
    #[serde(rename = "auth.otpSessionTtlMinutes")]
    pub auth_otp_session_ttl_minutes: i64,
    #[serde(rename = "auth.requireOtp")]
    pub auth_require_otp: bool,
    #[serde(rename = "rateLimit.api.windowSec")]
    pub rate_limit_api_window_sec: u64,
    #[serde(rename = "rateLimit.api.max")]
    pub rate_limit_api_max: u32,
    #[serde(rename = "rateLimit.login.windowSec")]
    pub rate_limit_login_window_sec: u64,
    #[serde(rename = "rateLimit.login.max")]
    pub rate_limit_login_max: u32,
    #[serde(rename = "rateLimit.otp.windowSec")]
    pub rate_limit_otp_window_sec: u64,
    #[serde(rename = "rateLimit.otp.max")]
    pub rate_limit_otp_max: u32,
}

impl AppSettings {
    pub fn from_config(config: &AppConfig) -> Self {
        Self {
            auth_otp_length: config.otp.length,
            auth_otp_step_seconds: config.otp.step_seconds as u32,
            auth_otp_window_steps: config.otp.window_steps,
            auth_otp_session_ttl_minutes: config.otp.session_ttl_minutes,
            auth_require_otp: config.otp.require_otp,
            rate_limit_api_window_sec: config.rate_limit.api_window_sec,
            rate_limit_api_max: config.rate_limit.api_max,
            rate_limit_login_window_sec: config.rate_limit.login_window_sec,
            rate_limit_login_max: config.rate_limit.login_max,
            rate_limit_otp_window_sec: config.rate_limit.otp_window_sec,
            rate_limit_otp_max: config.rate_limit.otp_max,
        }
    }
}

pub const SETTING_KEYS: [&str; 11] = [
    "auth.otpLength",
    "auth.otpStepSeconds",
    "auth.otpWindowSteps",
    "auth.otpSessionTtlMinutes",
    "auth.requireOtp",
    "rateLimit.api.windowSec",
    "rateLimit.api.max",
    "rateLimit.login.windowSec",
    "rateLimit.login.max",
    "rateLimit.otp.windowSec",
    "rateLimit.otp.max",
];

pub fn is_known_key(key: &str) -> bool {
    SETTING_KEYS.contains(&key)
}

/// Mirrors `validateSetting` including its exact error messages.
pub fn validate_setting(key: &str, value: &Value) -> Result<Value, String> {
    if !is_known_key(key) {
        return Err(format!("Unknown setting: {key}"));
    }

    if key == "auth.requireOtp" {
        return match value.as_bool() {
            Some(flag) => Ok(Value::Bool(flag)),
            None => Err(format!("{key} must be a boolean")),
        };
    }

    let Some(number) = value.as_f64() else {
        return Err(format!("{key} must be a number"));
    };
    if !number.is_finite() {
        return Err(format!("{key} must be a number"));
    }

    if key == "auth.otpLength" && !(4.0..=8.0).contains(&number) {
        return Err("auth.otpLength must be between 4 and 8".to_string());
    }
    if key.ends_with(".max") && !(1.0..=100_000.0).contains(&number) {
        return Err(format!("{key} must be between 1 and 100000"));
    }
    if key.ends_with(".windowSec") && !(10.0..=86_400.0).contains(&number) {
        return Err(format!("{key} must be between 10 and 86400 seconds"));
    }
    if key == "auth.otpStepSeconds" && !(15.0..=120.0).contains(&number) {
        return Err("auth.otpStepSeconds must be between 15 and 120".to_string());
    }

    Ok(Value::from(number))
}

fn apply(setting: &mut AppSettings, key: &str, value: &Value) {
    let number = value.as_f64().unwrap_or_default();
    let flag = value.as_bool().unwrap_or_default();

    match key {
        "auth.otpLength" => setting.auth_otp_length = number as u32,
        "auth.otpStepSeconds" => setting.auth_otp_step_seconds = number as u32,
        "auth.otpWindowSteps" => setting.auth_otp_window_steps = number as u32,
        "auth.otpSessionTtlMinutes" => setting.auth_otp_session_ttl_minutes = number as i64,
        "auth.requireOtp" => setting.auth_require_otp = flag,
        "rateLimit.api.windowSec" => setting.rate_limit_api_window_sec = number as u64,
        "rateLimit.api.max" => setting.rate_limit_api_max = number as u32,
        "rateLimit.login.windowSec" => setting.rate_limit_login_window_sec = number as u64,
        "rateLimit.login.max" => setting.rate_limit_login_max = number as u32,
        "rateLimit.otp.windowSec" => setting.rate_limit_otp_window_sec = number as u64,
        "rateLimit.otp.max" => setting.rate_limit_otp_max = number as u32,
        _ => {}
    }
}

pub fn defaults_for(config: &AppConfig) -> AppSettings {
    AppSettings::from_config(config)
}

#[derive(Debug, Default)]
pub struct SettingsService {
    cache: Mutex<Option<(AppSettings, Instant)>>,
}

impl SettingsService {
    pub fn new() -> Self {
        Self::default()
    }

    pub async fn get_all(&self, pool: &PgPool, config: &AppConfig) -> AppSettings {
        if let Some((cached, fetched_at)) = *self.cache.lock().expect("settings lock poisoned") {
            if fetched_at.elapsed() < CACHE_TTL {
                return cached;
            }
        }

        let mut merged = defaults_for(config);

        match sqlx::query_as::<_, (String, String)>(r#"SELECT key, value FROM "AppSetting""#)
            .fetch_all(pool)
            .await
        {
            Ok(rows) => {
                for (key, raw) in rows {
                    if !is_known_key(&key) {
                        continue;
                    }
                    match serde_json::from_str::<Value>(&raw)
                        .ok()
                        .and_then(|parsed| validate_setting(&key, &parsed).ok())
                    {
                        Some(value) => apply(&mut merged, &key, &value),
                        None => tracing::warn!(key = %key, "Ignoring malformed AppSetting row"),
                    }
                }
            }
            Err(err) => {
                tracing::error!(error = %err, "Failed to load AppSetting overrides");
                merged = defaults_for(config);
            }
        }

        *self.cache.lock().expect("settings lock poisoned") = Some((merged, Instant::now()));
        merged
    }

    /// Upserts validated overrides then returns the merged settings.
    pub async fn update(
        &self,
        pool: &PgPool,
        config: &AppConfig,
        overrides: &[(String, Value)],
    ) -> Result<AppSettings, ApiError> {
        let mut validated = Vec::with_capacity(overrides.len());

        for (key, value) in overrides {
            match validate_setting(key, value) {
                Ok(valid) => validated.push((key.clone(), valid)),
                Err(message) => {
                    return Err(ApiError::validation(vec![crate::error::FieldError::new(
                        key.clone(),
                        message,
                    )]))
                }
            }
        }

        let mut transaction = pool.begin().await?;
        for (key, value) in &validated {
            sqlx::query(
                r#"INSERT INTO "AppSetting" (key, value, "updatedAt")
                   VALUES ($1, $2, NOW())
                   ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, "updatedAt" = NOW()"#,
            )
            .bind(key)
            .bind(value.to_string())
            .execute(&mut *transaction)
            .await?;
        }
        transaction.commit().await?;

        self.invalidate();
        tracing::info!(count = validated.len(), "Dynamic settings updated");

        Ok(self.get_all(pool, config).await)
    }

    pub fn invalidate(&self) {
        *self.cache.lock().expect("settings lock poisoned") = None;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn validates_ranges_like_node() {
        assert!(validate_setting("auth.otpLength", &json!(3)).is_err());
        assert!(validate_setting("auth.otpLength", &json!(6)).is_ok());
        assert!(validate_setting("rateLimit.api.max", &json!(0)).is_err());
        assert!(validate_setting("rateLimit.api.windowSec", &json!(5)).is_err());
        assert!(validate_setting("auth.otpStepSeconds", &json!(10)).is_err());
        assert!(validate_setting("auth.requireOtp", &json!("yes")).is_err());
        assert!(validate_setting("nope.key", &json!(1)).is_err());
    }

    #[test]
    fn applies_typed_values() {
        let mut settings = AppSettings {
            auth_otp_length: 6,
            auth_otp_step_seconds: 30,
            auth_otp_window_steps: 1,
            auth_otp_session_ttl_minutes: 5,
            auth_require_otp: true,
            rate_limit_api_window_sec: 900,
            rate_limit_api_max: 600,
            rate_limit_login_window_sec: 900,
            rate_limit_login_max: 8,
            rate_limit_otp_window_sec: 900,
            rate_limit_otp_max: 6,
        };

        apply(&mut settings, "auth.otpLength", &json!(8));
        apply(&mut settings, "auth.requireOtp", &json!(false));
        assert_eq!(settings.auth_otp_length, 8);
        assert!(!settings.auth_require_otp);
    }
}
