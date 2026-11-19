//! Port of `server/services/auth/google.service.ts`.
//!
//! The ID token is verified by Google's tokeninfo endpoint (8s timeout) rather
//! than locally, exactly like the Node service.

use std::time::Duration;

use serde_json::Value;

const TOKENINFO_URL: &str = "https://oauth2.googleapis.com/tokeninfo";
const TIMEOUT: Duration = Duration::from_secs(8);

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GoogleProfile {
    pub email: String,
    pub name: String,
    pub picture: Option<String>,
}

/// JavaScript `Number(value)` for the subset of JSON values it can coerce.
fn js_number(value: &Value) -> Option<f64> {
    match value {
        Value::Number(number) => number.as_f64(),
        Value::String(text) => {
            let trimmed = text.trim();
            if trimmed.is_empty() {
                Some(0.0)
            } else {
                trimmed.parse::<f64>().ok()
            }
        }
        Value::Bool(flag) => Some(if *flag { 1.0 } else { 0.0 }),
        Value::Null => Some(0.0),
        _ => None,
    }
}

pub fn verify_google_payload(payload: &Value, client_id: &str) -> Option<GoogleProfile> {
    let aud = payload.get("aud")?;
    let aud = aud.as_str()?;
    if !client_id.is_empty() && aud != client_id {
        return None;
    }

    let iss = payload.get("iss").and_then(Value::as_str)?;
    if iss != "accounts.google.com" && iss != "https://accounts.google.com" {
        return None;
    }

    let exp = payload.get("exp").and_then(js_number)?;
    if !exp.is_finite() || exp * 1000.0 <= chrono::Utc::now().timestamp_millis() as f64 {
        return None;
    }

    let email = payload.get("email").and_then(Value::as_str)?;
    if !email.contains('@') {
        return None;
    }

    let verified = matches!(payload.get("email_verified"), Some(Value::Bool(true)))
        || matches!(
            payload.get("email_verified"),
            Some(Value::String(value)) if value.as_str() == "true"
        );
    if !verified {
        return None;
    }

    let given = payload
        .get("given_name")
        .and_then(Value::as_str)
        .unwrap_or("");
    let family = payload
        .get("family_name")
        .and_then(Value::as_str)
        .unwrap_or("");

    let name = payload
        .get("name")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_string)
        .or_else(|| {
            let parts: Vec<&str> = [given, family]
                .into_iter()
                .filter(|part| !part.is_empty())
                .collect();
            if parts.is_empty() {
                None
            } else {
                Some(parts.join(" "))
            }
        })
        .unwrap_or_else(|| email.split('@').next().unwrap_or("").to_string());

    Some(GoogleProfile {
        email: email.to_lowercase(),
        name,
        picture: payload
            .get("picture")
            .and_then(Value::as_str)
            .map(str::to_string),
    })
}

pub async fn verify_google_id_token(id_token: &str, client_id: &str) -> Option<GoogleProfile> {
    let client = reqwest::Client::builder().timeout(TIMEOUT).build().ok()?;

    let response = client
        .get(TOKENINFO_URL)
        .query(&[("id_token", id_token)])
        .send()
        .await
        .ok()?;

    if !response.status().is_success() {
        return None;
    }

    let payload: Value = response.json().await.ok()?;
    verify_google_payload(&payload, client_id)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{json, Value};

    const CLIENT_ID: &str = "test-client.apps.googleusercontent.com";

    fn base_payload() -> Value {
        json!({
            "aud": CLIENT_ID,
            "iss": "accounts.google.com",
            "email": "User@Example.com",
            "email_verified": true,
            "exp": chrono::Utc::now().timestamp() + 3600,
            "name": "User Example",
            "picture": "https://lh3.googleusercontent.com/avatar",
        })
    }

    #[test]
    fn accepts_a_valid_payload() {
        let profile = verify_google_payload(&base_payload(), CLIENT_ID).expect("profile");
        assert_eq!(profile.email, "user@example.com");
        assert_eq!(profile.name, "User Example");
        assert_eq!(
            profile.picture.as_deref(),
            Some("https://lh3.googleusercontent.com/avatar")
        );
    }

    #[test]
    fn rejects_mismatched_audience() {
        let mut payload = base_payload();
        payload["aud"] = json!("other.apps.googleusercontent.com");
        assert!(verify_google_payload(&payload, CLIENT_ID).is_none());
    }

    #[test]
    fn accepts_both_issuers() {
        let mut payload = base_payload();
        payload["iss"] = json!("https://accounts.google.com");
        assert_eq!(
            verify_google_payload(&payload, CLIENT_ID).unwrap().email,
            "user@example.com"
        );

        payload["iss"] = json!("evil.example.com");
        assert!(verify_google_payload(&payload, CLIENT_ID).is_none());
    }

    #[test]
    fn rejects_expired_tokens() {
        let mut payload = base_payload();
        payload["exp"] = json!(chrono::Utc::now().timestamp() - 60);
        assert!(verify_google_payload(&payload, CLIENT_ID).is_none());
    }

    #[test]
    fn rejects_unverified_email() {
        for value in [json!(false), json!("false"), Value::Null] {
            let mut payload = base_payload();
            payload["email_verified"] = value;
            assert!(verify_google_payload(&payload, CLIENT_ID).is_none());
        }
    }

    #[test]
    fn accepts_string_true() {
        let mut payload = base_payload();
        payload["email_verified"] = json!("true");
        assert!(verify_google_payload(&payload, CLIENT_ID).is_some());
    }

    #[test]
    fn builds_a_name_from_given_and_family() {
        let mut payload = base_payload();
        payload.as_object_mut().unwrap().remove("name");
        payload["given_name"] = json!("Jane");
        payload["family_name"] = json!("Doe");
        assert_eq!(
            verify_google_payload(&payload, CLIENT_ID).unwrap().name,
            "Jane Doe"
        );
    }

    #[test]
    fn falls_back_to_email_prefix() {
        let mut payload = base_payload();
        payload.as_object_mut().unwrap().remove("name");
        assert_eq!(
            verify_google_payload(&payload, CLIENT_ID).unwrap().name,
            "User"
        );
    }
}
