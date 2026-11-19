//! Port of `server/validators/auth.validator.ts`.

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::error::{ApiError, FieldError};

use super::common::{is_avatar_data_url, is_email, is_otp, password_strength_problem, Errors};

#[derive(Debug, Clone, Deserialize)]
pub struct LoginInput {
    pub email: String,
    pub password: String,
}

impl LoginInput {
    pub fn validate(mut self) -> Result<Self, ApiError> {
        self.email = self.email.trim().to_string();
        let mut errors = Errors::new();

        if self.email.is_empty() {
            errors.add("email", "Email is required");
        } else if !is_email(&self.email) {
            errors.add("email", "Valid email is required");
        } else if self.email.len() > 254 {
            errors.add("email", "Email is too long");
        }

        if self.password.is_empty() {
            errors.add("password", "Password is required");
        } else if self.password.len() > 200 {
            errors.add("password", "Password is too long");
        }

        errors.finish()?;
        Ok(self)
    }
}

fn validate_otp_field(errors: &mut Errors, field: &str, otp: &str) {
    if !is_otp(otp) {
        errors.add(field, "OTP must be a 4-8 digit code");
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct VerifyOtpInput {
    #[serde(rename = "otpSession")]
    pub otp_session: String,
    pub otp: String,
}

impl VerifyOtpInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        let mut errors = Errors::new();
        if self.otp_session.is_empty() {
            errors.add("otpSession", "OTP session is required");
        }
        validate_otp_field(&mut errors, "otp", &self.otp);
        errors.finish()?;
        Ok(self)
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct Setup2faInput {
    #[serde(rename = "setupToken")]
    pub setup_token: String,
}

impl Setup2faInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        if self.setup_token.is_empty() {
            return Err(ApiError::validation(vec![crate::error::FieldError::new(
                "setupToken",
                "Setup token is required",
            )]));
        }
        Ok(self)
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct Enable2faInput {
    #[serde(rename = "setupToken")]
    pub setup_token: String,
    pub otp: String,
}

impl Enable2faInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        let mut errors = Errors::new();
        if self.setup_token.is_empty() {
            errors.add("setupToken", "Setup token is required");
        }
        validate_otp_field(&mut errors, "otp", &self.otp);
        errors.finish()?;
        Ok(self)
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct Disable2faInput {
    pub otp: String,
}

impl Disable2faInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        let mut errors = Errors::new();
        validate_otp_field(&mut errors, "otp", &self.otp);
        errors.finish()?;
        Ok(self)
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct ChangePasswordInput {
    #[serde(rename = "currentPassword")]
    pub current_password: String,
    #[serde(rename = "newPassword")]
    pub new_password: String,
}

impl ChangePasswordInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        let mut errors = Errors::new();

        if self.current_password.is_empty() {
            errors.add("currentPassword", "Current password is required");
        } else if self.current_password.len() > 200 {
            errors.add("currentPassword", "Current password is too long");
        }

        if let Some(message) = password_strength_problem(&self.new_password) {
            errors.add("newPassword", message);
        } else if self.current_password == self.new_password {
            errors.add(
                "newPassword",
                "New password must differ from the current password",
            );
        }

        errors.finish()?;
        Ok(self)
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct Reset2faInput {
    pub password: String,
}

impl Reset2faInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        let mut errors = Errors::new();
        if self.password.is_empty() {
            errors.add("password", "Password is required");
        } else if self.password.len() > 200 {
            errors.add("password", "Password is too long");
        }
        errors.finish()?;
        Ok(self)
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateAvatarInput {
    #[serde(rename = "avatarUrl")]
    pub avatar_url: String,
}

impl UpdateAvatarInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        let mut errors = Errors::new();
        if !is_avatar_data_url(&self.avatar_url) {
            errors.add(
                "avatarUrl",
                "avatarUrl must be a base64 image data URL (png, jpeg, webp or gif)",
            );
        } else if self.avatar_url.len() > 700_000 {
            errors.add(
                "avatarUrl",
                "Avatar image is too large — the maximum is 500KB",
            );
        }
        errors.finish()?;
        Ok(self)
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateProfileInput {
    pub name: String,
}

impl UpdateProfileInput {
    pub fn validate(mut self) -> Result<Self, ApiError> {
        self.name = self.name.trim().to_string();
        let mut errors = Errors::new();
        if self.name.is_empty() {
            errors.add("name", "Name is required");
        } else if self.name.chars().count() > 100 {
            errors.add("name", "Name is too long");
        }
        errors.finish()?;
        Ok(self)
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct GoogleLoginInput {
    pub credential: String,
}

impl GoogleLoginInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        let mut errors = Errors::new();
        if self.credential.is_empty() {
            errors.add("credential", "Google credential is required");
        } else if self.credential.len() > 8192 {
            errors.add("credential", "Google credential is too long");
        }
        errors.finish()?;
        Ok(self)
    }
}

/// `updateSettingsSchema` — every field optional, ranges enforced.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct UpdateSettingsInput {
    #[serde(rename = "auth.otpLength")]
    pub auth_otp_length: Option<u32>,
    #[serde(rename = "auth.otpStepSeconds")]
    pub auth_otp_step_seconds: Option<u32>,
    #[serde(rename = "auth.otpWindowSteps")]
    pub auth_otp_window_steps: Option<u32>,
    #[serde(rename = "auth.otpSessionTtlMinutes")]
    pub auth_otp_session_ttl_minutes: Option<u32>,
    #[serde(rename = "auth.requireOtp")]
    pub auth_require_otp: Option<bool>,
    #[serde(rename = "rateLimit.api.windowSec")]
    pub rate_limit_api_window_sec: Option<u32>,
    #[serde(rename = "rateLimit.api.max")]
    pub rate_limit_api_max: Option<u32>,
    #[serde(rename = "rateLimit.login.windowSec")]
    pub rate_limit_login_window_sec: Option<u32>,
    #[serde(rename = "rateLimit.login.max")]
    pub rate_limit_login_max: Option<u32>,
    #[serde(rename = "rateLimit.otp.windowSec")]
    pub rate_limit_otp_window_sec: Option<u32>,
    #[serde(rename = "rateLimit.otp.max")]
    pub rate_limit_otp_max: Option<u32>,
}

fn check_range(errors: &mut Errors, field: &str, value: Option<u32>, min: u32, max: u32) {
    if let Some(value) = value {
        if value < min || value > max {
            errors.add(field, format!("Must be between {min} and {max}"));
        }
    }
}

impl UpdateSettingsInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        let mut errors = Errors::new();

        check_range(&mut errors, "auth.otpLength", self.auth_otp_length, 4, 8);
        check_range(
            &mut errors,
            "auth.otpStepSeconds",
            self.auth_otp_step_seconds,
            15,
            120,
        );
        check_range(
            &mut errors,
            "auth.otpWindowSteps",
            self.auth_otp_window_steps,
            0,
            2,
        );
        check_range(
            &mut errors,
            "auth.otpSessionTtlMinutes",
            self.auth_otp_session_ttl_minutes,
            1,
            30,
        );
        check_range(
            &mut errors,
            "rateLimit.api.windowSec",
            self.rate_limit_api_window_sec,
            10,
            86400,
        );
        check_range(
            &mut errors,
            "rateLimit.api.max",
            self.rate_limit_api_max,
            1,
            100000,
        );
        check_range(
            &mut errors,
            "rateLimit.login.windowSec",
            self.rate_limit_login_window_sec,
            10,
            86400,
        );
        check_range(
            &mut errors,
            "rateLimit.login.max",
            self.rate_limit_login_max,
            1,
            100000,
        );
        check_range(
            &mut errors,
            "rateLimit.otp.windowSec",
            self.rate_limit_otp_window_sec,
            10,
            86400,
        );
        check_range(
            &mut errors,
            "rateLimit.otp.max",
            self.rate_limit_otp_max,
            1,
            100000,
        );

        errors.finish()?;
        Ok(self)
    }
}

// ---------------------------------------------------------------------------
// Legacy `AuthController.register` body handling
// (`server/controllers/auth.controller.ts`). No zod: falsy fields produce one
// generic 400 message, everything else is normalised before the insert.
// ---------------------------------------------------------------------------

#[derive(Debug, Clone)]
pub struct RegisterInput {
    /// Trimmed and lowercased email.
    pub email: String,
    pub password: String,
    /// Trimmed name.
    pub name: String,
    pub role: String,
}

fn body_string<'a>(body: &'a Value, field: &str) -> &'a str {
    body.get(field).and_then(Value::as_str).unwrap_or("")
}

pub fn parse_register_input(body: &Value) -> Result<RegisterInput, ApiError> {
    let email = body_string(body, "email");
    let password = body_string(body, "password");
    let name = body_string(body, "name");

    if email.is_empty() || password.is_empty() || name.is_empty() {
        return Err(ApiError::bad("Email, password, and name are required"));
    }

    let role = body_string(body, "role");
    let role = if role.is_empty() { "operator" } else { role };

    Ok(RegisterInput {
        email: email.trim().to_lowercase(),
        password: password.to_string(),
        name: name.trim().to_string(),
        role: role.to_string(),
    })
}

// ---------------------------------------------------------------------------
// `updateSettingsSchema` emulation.
//
// The zod schema is `.object({...}).strict().partial()`, so unknown keys, wrong
// types, non-integer numbers and out-of-range values all surface as
// `{ success: false, error: "Validation failed", details: [{ path, message }] }`.
// Parsing the raw JSON body (instead of a typed struct) is what lets us match
// zod's messages and accept an empty body as `{}`.
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Copy)]
enum SettingRule {
    Bool,
    Int { min: i64, max: i64 },
}

fn setting_rule(key: &str) -> Option<SettingRule> {
    Some(match key {
        "auth.requireOtp" => SettingRule::Bool,
        "auth.otpLength" => SettingRule::Int { min: 4, max: 8 },
        "auth.otpStepSeconds" => SettingRule::Int { min: 15, max: 120 },
        "auth.otpWindowSteps" => SettingRule::Int { min: 0, max: 2 },
        "auth.otpSessionTtlMinutes" => SettingRule::Int { min: 1, max: 30 },
        "rateLimit.api.windowSec" | "rateLimit.login.windowSec" | "rateLimit.otp.windowSec" => {
            SettingRule::Int {
                min: 10,
                max: 86_400,
            }
        }
        "rateLimit.api.max" | "rateLimit.login.max" | "rateLimit.otp.max" => SettingRule::Int {
            min: 1,
            max: 100_000,
        },
        _ => return None,
    })
}

fn json_type_name(value: &Value) -> &'static str {
    match value {
        Value::Null => "null",
        Value::Bool(_) => "boolean",
        Value::Number(_) => "number",
        Value::String(_) => "string",
        Value::Array(_) => "array",
        Value::Object(_) => "object",
    }
}

/// Validates the `PUT /api/auth/settings` body and returns the overrides in the
/// shape expected by `SettingsService::update`.
pub fn validate_settings_overrides(body: &Value) -> Result<Vec<(String, Value)>, ApiError> {
    let Some(object) = body.as_object() else {
        return Err(ApiError::validation(vec![FieldError::new(
            "",
            format!("Expected object, received {}", json_type_name(body)),
        )]));
    };

    let mut errors = Vec::new();
    let mut overrides = Vec::with_capacity(object.len());
    let mut unknown = Vec::new();

    for (key, value) in object {
        let Some(rule) = setting_rule(key) else {
            unknown.push(key.clone());
            continue;
        };

        match rule {
            SettingRule::Bool => match value.as_bool() {
                Some(flag) => overrides.push((key.clone(), Value::Bool(flag))),
                None => errors.push(FieldError::new(
                    key.clone(),
                    format!("Expected boolean, received {}", json_type_name(value)),
                )),
            },
            SettingRule::Int { min, max } => {
                let Some(number) = value.as_f64() else {
                    errors.push(FieldError::new(
                        key.clone(),
                        format!("Expected number, received {}", json_type_name(value)),
                    ));
                    continue;
                };

                if number.fract() != 0.0 {
                    errors.push(FieldError::new(
                        key.clone(),
                        "Expected integer, received float",
                    ));
                } else if (number as i64) < min {
                    errors.push(FieldError::new(
                        key.clone(),
                        format!("Number must be greater than or equal to {min}"),
                    ));
                } else if (number as i64) > max {
                    errors.push(FieldError::new(
                        key.clone(),
                        format!("Number must be less than or equal to {max}"),
                    ));
                } else {
                    overrides.push((key.clone(), Value::from(number as i64)));
                }
            }
        }
    }

    if !unknown.is_empty() {
        let listed = unknown
            .iter()
            .map(|key| format!("'{key}'"))
            .collect::<Vec<_>>()
            .join(", ");
        errors.push(FieldError::new(
            "",
            format!("Unrecognized key(s) in object: {listed}"),
        ));
    }

    if errors.is_empty() {
        Ok(overrides)
    } else {
        Err(ApiError::validation(errors))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn login_trims_and_requires_email() {
        let input = LoginInput {
            email: "  admin@retailer-system.com ".into(),
            password: "secret".into(),
        }
        .validate()
        .unwrap();
        assert_eq!(input.email, "admin@retailer-system.com");

        assert!(LoginInput {
            email: "nope".into(),
            password: "x".into()
        }
        .validate()
        .is_err());
    }

    #[test]
    fn change_password_rejects_reuse() {
        let result = ChangePasswordInput {
            current_password: "abcd1234".into(),
            new_password: "abcd1234".into(),
        }
        .validate();
        assert!(result.is_err());
    }

    #[test]
    fn settings_ranges_are_enforced() {
        let mut input = UpdateSettingsInput::default();
        input.auth_otp_length = Some(9);
        assert!(input.validate().is_err());

        let mut ok = UpdateSettingsInput::default();
        ok.auth_otp_length = Some(6);
        assert!(ok.validate().is_ok());
    }

    fn details(error: ApiError) -> Vec<FieldError> {
        match error {
            ApiError::Validation(fields) => fields,
            other => panic!("expected validation error, got {other:?}"),
        }
    }

    #[test]
    fn settings_body_accepts_empty_object_and_valid_partial() {
        assert!(validate_settings_overrides(&json!({})).unwrap().is_empty());

        let overrides = validate_settings_overrides(&json!({
            "auth.otpLength": 7,
            "auth.requireOtp": false,
        }))
        .unwrap();
        assert_eq!(overrides.len(), 2);
        assert!(overrides.contains(&("auth.otpLength".into(), json!(7))));
        assert!(overrides.contains(&("auth.requireOtp".into(), json!(false))));
    }

    #[test]
    fn settings_body_reports_unknown_keys_like_zod_strict() {
        let fields = details(validate_settings_overrides(&json!({ "nope": 1 })).unwrap_err());
        assert_eq!(fields.len(), 1);
        assert_eq!(fields[0].path, "");
        assert_eq!(fields[0].message, "Unrecognized key(s) in object: 'nope'");
    }

    #[test]
    fn settings_body_reports_range_and_type_messages() {
        let fields =
            details(validate_settings_overrides(&json!({ "auth.otpLength": 9 })).unwrap_err());
        assert_eq!(fields[0].path, "auth.otpLength");
        assert_eq!(fields[0].message, "Number must be less than or equal to 8");

        let fields =
            details(validate_settings_overrides(&json!({ "rateLimit.api.max": 0 })).unwrap_err());
        assert_eq!(
            fields[0].message,
            "Number must be greater than or equal to 1"
        );

        let fields =
            details(validate_settings_overrides(&json!({ "auth.otpLength": "6" })).unwrap_err());
        assert_eq!(fields[0].message, "Expected number, received string");

        let fields =
            details(validate_settings_overrides(&json!({ "auth.otpLength": 6.5 })).unwrap_err());
        assert_eq!(fields[0].message, "Expected integer, received float");

        let fields = details(
            validate_settings_overrides(&json!({ "auth.requireOtp": "true" })).unwrap_err(),
        );
        assert_eq!(fields[0].message, "Expected boolean, received string");
    }

    #[test]
    fn settings_body_rejects_non_objects() {
        let fields = details(validate_settings_overrides(&json!([])).unwrap_err());
        assert_eq!(fields[0].path, "");
        assert_eq!(fields[0].message, "Expected object, received array");
    }

    #[test]
    fn register_requires_falsy_fields_and_normalises() {
        assert!(parse_register_input(&json!({})).is_err());
        assert!(parse_register_input(&json!({ "email": "a@b.c", "password": "" })).is_err());

        let input = parse_register_input(&json!({
            "email": "  Admin@Example.COM ",
            "password": "secret",
            "name": "  Admin  ",
        }))
        .unwrap();
        assert_eq!(input.email, "admin@example.com");
        assert_eq!(input.name, "Admin");
        assert_eq!(input.role, "operator");
    }

    #[test]
    fn register_keeps_explicit_role() {
        let input = parse_register_input(&json!({
            "email": "a@b.c",
            "password": "secret",
            "name": "Admin",
            "role": "superadmin",
        }))
        .unwrap();
        assert_eq!(input.role, "superadmin");
    }
}
