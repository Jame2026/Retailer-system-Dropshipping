//! Port of `server/integrations/zendrop/zendrop.client.ts`.
//!
//! The Node client deliberately falls back to a simulated success whenever the
//! API call fails, so a backup-supplier outage never blocks an order.

use std::time::Duration;

use rand::Rng;
use serde_json::{json, Value};

use crate::config::AppConfig;
use crate::error::ApiError;

const REQUEST_TIMEOUT: Duration = Duration::from_secs(10);

pub struct ZendropClient {
    http: reqwest::Client,
    base_url: String,
    api_key: Option<String>,
}

impl ZendropClient {
    pub fn new(config: &AppConfig) -> Result<Self, ApiError> {
        let http = reqwest::Client::builder()
            .timeout(REQUEST_TIMEOUT)
            .build()?;

        Ok(Self {
            http,
            base_url: config.zendrop_base_url.trim_end_matches('/').to_string(),
            api_key: config.zendrop_api_key.clone(),
        })
    }

    pub fn is_sandbox(&self) -> bool {
        match self.api_key.as_deref() {
            None | Some("") => true,
            Some(key) => key.starts_with("sample_") || key.starts_with("dev_"),
        }
    }

    /// `POST /orders`. Mirrors the Node fallback: errors return a simulated
    /// `PAID` order instead of propagating the failure.
    pub async fn create_order(&self, payload: &Value) -> Value {
        if self.is_sandbox() {
            return mock_order(payload);
        }

        let request = self
            .http
            .post(format!("{}/orders", self.base_url))
            .bearer_auth(self.api_key.as_deref().unwrap_or_default())
            .json(payload)
            .send()
            .await;

        match request {
            Ok(response) => match response.json::<Value>().await {
                Ok(body) => body,
                Err(err) => {
                    tracing::warn!(error = %err, "Zendrop returned invalid JSON; using sandbox response");
                    mock_order(payload)
                }
            },
            Err(err) => {
                tracing::warn!(error = %err, "Zendrop API call failed; using sandbox response");
                mock_order(payload)
            }
        }
    }

    /// `GET /orders/{id}/tracking`, with the same simulated fallback.
    pub async fn get_tracking_info(&self, zendrop_order_id: &str) -> Value {
        if self.is_sandbox() {
            return mock_tracking();
        }

        let request = self
            .http
            .get(format!(
                "{}/orders/{}/tracking",
                self.base_url, zendrop_order_id
            ))
            .bearer_auth(self.api_key.as_deref().unwrap_or_default())
            .send()
            .await;

        match request {
            Ok(response) => match response.json::<Value>().await {
                Ok(body) => body,
                Err(_) => mock_tracking(),
            },
            Err(_) => mock_tracking(),
        }
    }
}

fn random_digits() -> u32 {
    rand::thread_rng().gen_range(10_000_000..100_000_000)
}

fn mock_order(payload: &Value) -> Value {
    let order_id = format!("ZD-ORD-{}", random_digits());
    if let Some(source_order_id) = payload.get("order_id") {
        tracing::info!(?source_order_id, %order_id, "Zendrop sandbox: created simulated order");
    }

    json!({
        "success": true,
        "order_id": order_id,
        "status": "PAID",
        "total": 0,
        "id": order_id,
        "fulfillment_status": "UNFULFILLED",
        "tracking_number": null,
    })
}

fn mock_tracking() -> Value {
    json!({
        "tracking_number": format!("920559017554{}", random_digits()),
        "carrier": "USPS",
        "status": "IN_TRANSIT",
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::{MemoryConfig, NodeEnv, OtpConfig, RateLimitConfig};
    use std::path::PathBuf;

    fn config_with_key(api_key: Option<&str>) -> AppConfig {
        AppConfig {
            host: "127.0.0.1".into(),
            port: 4000,
            env: NodeEnv::Test,
            app_url: "http://localhost:4000".into(),
            database_url: "postgres://localhost/test".into(),
            direct_url: None,
            jwt_secret: "test-secret".into(),
            jwt_expires_in: "7d".into(),
            cj_api_email: None,
            cj_api_key: String::new(),
            cj_base_url: "https://example.invalid".into(),
            zendrop_api_key: api_key.map(str::to_string),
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
    fn sandbox_detection_matches_node() {
        assert!(ZendropClient::new(&config_with_key(None))
            .unwrap()
            .is_sandbox());
        assert!(ZendropClient::new(&config_with_key(Some("")))
            .unwrap()
            .is_sandbox());
        assert!(ZendropClient::new(&config_with_key(Some("sample_abc")))
            .unwrap()
            .is_sandbox());
        assert!(ZendropClient::new(&config_with_key(Some("dev_abc")))
            .unwrap()
            .is_sandbox());
        assert!(!ZendropClient::new(&config_with_key(Some("live_abc")))
            .unwrap()
            .is_sandbox());
    }

    #[tokio::test]
    async fn sandbox_order_is_paid() {
        let client = ZendropClient::new(&config_with_key(None)).unwrap();
        let order = client.create_order(&json!({ "order_id": "1" })).await;
        assert_eq!(order["status"], json!("PAID"));
        assert!(order["order_id"].as_str().unwrap().starts_with("ZD-ORD-"));
    }
}
