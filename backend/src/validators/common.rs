use crate::error::{ApiError, FieldError};

/// Accumulates zod-style field errors.
#[derive(Debug, Default)]
pub struct Errors {
    fields: Vec<FieldError>,
}

impl Errors {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn add(&mut self, path: &str, message: impl Into<String>) {
        self.fields.push(FieldError::new(path, message));
    }

    pub fn add_if(&mut self, condition: bool, path: &str, message: impl Into<String>) {
        if condition {
            self.add(path, message);
        }
    }

    pub fn is_empty(&self) -> bool {
        self.fields.is_empty()
    }

    pub fn finish(self) -> Result<(), ApiError> {
        if self.fields.is_empty() {
            Ok(())
        } else {
            Err(ApiError::validation(self.fields))
        }
    }
}

/// Pragmatic email check: non-empty, single `@`, dotted domain, no whitespace,
/// max 254 chars. zod's own regex is stricter about local-part quoting; this
/// accepts the same real-world addresses used by the admin UI.
pub fn is_email(value: &str) -> bool {
    let value = value.trim();
    if value.is_empty() || value.len() > 254 || value.chars().any(char::is_whitespace) {
        return false;
    }

    let mut parts = value.split('@');
    let (Some(local), Some(domain), None) = (parts.next(), parts.next(), parts.next()) else {
        return false;
    };

    !local.is_empty()
        && domain.contains('.')
        && !domain.starts_with('.')
        && !domain.ends_with('.')
        && domain.len() >= 3
}

pub fn is_uuid(value: &str) -> bool {
    uuid::Uuid::parse_str(value).is_ok()
}

/// `z.string().url()` equivalent for the schemes this API accepts.
pub fn is_url(value: &str) -> bool {
    let lower = value.trim().to_ascii_lowercase();
    (lower.starts_with("http://") || lower.starts_with("https://")) && lower.len() > 8
}

/// `^\d{4,8}$`
pub fn is_otp(value: &str) -> bool {
    (4..=8).contains(&value.len()) && value.chars().all(|ch| ch.is_ascii_digit())
}

/// New password rule: 8-200 chars, at least one letter and one digit.
pub fn password_strength_problem(value: &str) -> Option<&'static str> {
    if value.len() < 8 {
        return Some("New password must be at least 8 characters");
    }
    if value.len() > 200 {
        return Some("New password must be at most 200 characters");
    }
    let has_letter = value.chars().any(|ch| ch.is_ascii_alphabetic());
    let has_digit = value.chars().any(|ch| ch.is_ascii_digit());
    if !has_letter || !has_digit {
        return Some("New password must contain letters and numbers");
    }
    None
}

/// Avatar data URL: `^data:image/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$`
pub fn is_avatar_data_url(value: &str) -> bool {
    let Some(rest) = value.strip_prefix("data:image/") else {
        return false;
    };
    let Some((mime, payload)) = rest.split_once(";base64,") else {
        return false;
    };
    if !matches!(mime, "png" | "jpg" | "jpeg" | "webp" | "gif") {
        return false;
    }
    let body = payload.trim_end_matches('=');
    let padding = payload.len() - body.len();
    padding <= 2
        && !body.is_empty()
        && body
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || ch == '+' || ch == '/')
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn email_rules() {
        assert!(is_email("admin@retailer-system.com"));
        assert!(!is_email("admin@localhost"));
        assert!(!is_email("admin@@example.com"));
        assert!(!is_email("has space@example.com"));
        assert!(!is_email(""));
    }

    #[test]
    fn uuid_rules() {
        assert!(is_uuid("018f4c2e-6a1b-7c3d-9e0f-1a2b3c4d5e6f"));
        assert!(!is_uuid("not-a-uuid"));
    }

    #[test]
    fn otp_rules() {
        assert!(is_otp("123456"));
        assert!(is_otp("1234"));
        assert!(is_otp("12345678"));
        assert!(!is_otp("123"));
        assert!(!is_otp("123456789"));
        assert!(!is_otp("12345a"));
    }

    #[test]
    fn password_rules() {
        assert!(password_strength_problem("short1").is_some());
        assert!(password_strength_problem("alllettersonly").is_some());
        assert!(password_strength_problem("12345678").is_some());
        assert!(password_strength_problem("abcd1234").is_none());
    }

    #[test]
    fn avatar_rules() {
        assert!(is_avatar_data_url("data:image/png;base64,iVBORw0KGgo="));
        assert!(is_avatar_data_url("data:image/jpeg;base64,abc123"));
        assert!(!is_avatar_data_url("data:image/bmp;base64,abc"));
        assert!(!is_avatar_data_url("data:image/png;base64,"));
        assert!(!is_avatar_data_url("https://example.com/a.png"));
    }

    #[test]
    fn url_rules() {
        assert!(is_url("https://example.com/p/1"));
        assert!(!is_url("ftp://example.com"));
        assert!(!is_url("not a url"));
    }

    #[test]
    fn errors_collect_and_fail_once() {
        let mut errors = Errors::new();
        errors.add("email", "Email is required");
        assert!(!errors.is_empty());
        assert!(errors.finish().is_err());
        assert!(Errors::new().finish().is_ok());
    }
}
