//! Port of `server/integrations/cj/cj.client.ts`.
//!
//! Behavior preserved deliberately:
//! * sandbox mode when the API key is missing or a `sample_`/`dev_` key;
//! * token cached until 60s before expiry, refreshed via `refreshToken`;
//! * one in-flight token request at a time;
//! * retry on CJ token-expired codes (1600001/2/3), QPS code 1600200 and
//!   transient network/429 errors, with the same backoff counts.

use std::sync::Arc;
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use tokio::sync::Mutex;

use crate::config::AppConfig;
use crate::error::ApiError;
use crate::utils::memory_cache::MemoryCache;

use super::limiter::CjRateLimiter;
use super::sandbox::mock_response;

pub const SANDBOX_TOKEN: &str = "sandbox-cj-jwt-token-active";
const REQUEST_TIMEOUT: Duration = Duration::from_secs(35);

#[derive(Debug, Default)]
struct TokenState {
    access_token: Option<String>,
    refresh_token: Option<String>,
    open_id: Option<String>,
    expires_at: Option<Instant>,
}

pub struct CjClient {
    http: reqwest::Client,
    base_url: String,
    api_key: String,
    limiter: CjRateLimiter,
    tokens: Mutex<TokenState>,
    /// Reused only for the short-lived account/category caches.
    pub cache: Arc<MemoryCache>,
}

impl CjClient {
    pub fn new(config: &AppConfig) -> Result<Self, ApiError> {
        let http = reqwest::Client::builder()
            .timeout(REQUEST_TIMEOUT)
            .build()?;

        Ok(Self {
            http,
            base_url: config.cj_base_url.trim_end_matches('/').to_string(),
            api_key: config.cj_api_key.clone(),
            limiter: CjRateLimiter::default(),
            tokens: Mutex::new(TokenState::default()),
            cache: Arc::new(MemoryCache::new()),
        })
    }

    pub fn is_sandbox(&self) -> bool {
        self.api_key.is_empty()
            || self.api_key.starts_with("sample_")
            || self.api_key.starts_with("dev_")
    }

    pub async fn open_id(&self) -> Option<String> {
        self.tokens.lock().await.open_id.clone()
    }

    pub async fn get_access_token(&self, force_refresh: bool) -> Result<String, ApiError> {
        if self.is_sandbox() {
            return Ok(SANDBOX_TOKEN.to_string());
        }

        {
            let state = self.tokens.lock().await;
            if !force_refresh {
                if let (Some(token), Some(expires_at)) = (&state.access_token, state.expires_at) {
                    if Instant::now() < expires_at - Duration::from_secs(60) {
                        return Ok(token.clone());
                    }
                }
            }
        }

        // Serialize token acquisition; the second waiter re-checks the cache.
        let mut state = self.tokens.lock().await;

        if !force_refresh {
            if let (Some(token), Some(expires_at)) = (&state.access_token, state.expires_at) {
                if Instant::now() < expires_at - Duration::from_secs(60) {
                    return Ok(token.clone());
                }
            }
        }

        if force_refresh {
            if let Some(refresh_token) = state.refresh_token.clone() {
                if let Some(token) = self
                    .refresh_access_token_locked(&mut state, &refresh_token)
                    .await
                {
                    return Ok(token);
                }
            }
        }

        self.limiter.wait().await;
        tracing::info!("Authenticating with CJ Dropshipping API 2.0");

        let response = self
            .http
            .post(format!("{}/authentication/getAccessToken", self.base_url))
            .json(&json!({ "apiKey": self.api_key }))
            .send()
            .await;

        let body: Value = match response {
            Ok(response) => match response.json().await {
                Ok(body) => body,
                Err(err) => {
                    tracing::warn!(error = %err, "CJ token endpoint returned invalid JSON");
                    return Ok(SANDBOX_TOKEN.to_string());
                }
            },
            Err(err) => {
                tracing::error!(error = %err, "Failed to obtain CJ access token; using sandbox token");
                return Ok(SANDBOX_TOKEN.to_string());
            }
        };

        if body.get("result").and_then(Value::as_bool) == Some(true) {
            if let Some(token) = body
                .pointer("/data/accessToken")
                .and_then(Value::as_str)
                .map(str::to_string)
            {
                state.access_token = Some(token.clone());
                state.refresh_token = body
                    .pointer("/data/refreshToken")
                    .and_then(Value::as_str)
                    .map(str::to_string);
                state.open_id = body
                    .pointer("/data/openId")
                    .and_then(Value::as_str)
                    .map(str::to_string);

                let expires_in = body
                    .pointer("/data/accessTokenExpiryDate")
                    .and_then(Value::as_str)
                    .and_then(|raw| chrono::DateTime::parse_from_rfc3339(raw).ok())
                    .map(|date| date.with_timezone(&chrono::Utc) - chrono::Utc::now())
                    .unwrap_or_else(|| chrono::Duration::days(180));

                let minimum = chrono::Duration::hours(1);
                let ttl = std::cmp::max(expires_in, minimum);
                state.expires_at =
                    Some(Instant::now() + Duration::from_secs(ttl.num_seconds().max(3600) as u64));

                tracing::info!(open_id = ?state.open_id, "CJ access token acquired and cached");
                return Ok(token);
            }
        }

        tracing::warn!("CJ token endpoint returned without accessToken");
        Ok(self.api_key.clone())
    }

    async fn refresh_access_token_locked(
        &self,
        state: &mut TokenState,
        refresh_token: &str,
    ) -> Option<String> {
        self.limiter.wait().await;
        tracing::info!("Refreshing CJ access token");

        let response = self
            .http
            .post(format!(
                "{}/authentication/refreshAccessToken",
                self.base_url
            ))
            .json(&json!({ "refreshToken": refresh_token }))
            .send()
            .await
            .ok()?;

        let body: Value = response.json().await.ok()?;

        if body.get("result").and_then(Value::as_bool) != Some(true) {
            return None;
        }

        let token = body
            .pointer("/data/accessToken")
            .and_then(Value::as_str)?
            .to_string();

        state.access_token = Some(token.clone());
        if let Some(new_refresh) = body.pointer("/data/refreshToken").and_then(Value::as_str) {
            state.refresh_token = Some(new_refresh.to_string());
        }

        let expires_in = body
            .pointer("/data/accessTokenExpiryDate")
            .and_then(Value::as_str)
            .and_then(|raw| chrono::DateTime::parse_from_rfc3339(raw).ok())
            .map(|date| date.with_timezone(&chrono::Utc) - chrono::Utc::now())
            .unwrap_or_else(|| chrono::Duration::days(180));

        let ttl = std::cmp::max(expires_in, chrono::Duration::hours(1));
        state.expires_at =
            Some(Instant::now() + Duration::from_secs(ttl.num_seconds().max(3600) as u64));

        Some(token)
    }

    /// `request()` with the same retry ladder as the Node client.
    pub async fn request(
        &self,
        endpoint: &str,
        method: reqwest::Method,
        data: Option<&Value>,
        params: Option<&Value>,
    ) -> Result<Value, ApiError> {
        self.request_inner(endpoint, method, data, params, 0).await
    }

    async fn request_inner(
        &self,
        endpoint: &str,
        method: reqwest::Method,
        data: Option<&Value>,
        params: Option<&Value>,
        retry_count: u32,
    ) -> Result<Value, ApiError> {
        if self.is_sandbox() {
            return Ok(mock_response(endpoint, params));
        }

        let token = self.get_access_token(false).await?;
        self.limiter.wait().await;

        let mut request = self
            .http
            .request(method.clone(), format!("{}{}", self.base_url, endpoint))
            .header("CJ-Access-Token", token);

        if let Some(data) = data {
            request = request.json(data);
        }
        if let Some(params) = params {
            let pairs: Vec<(String, String)> = params
                .as_object()
                .map(|object| {
                    object
                        .iter()
                        .filter(|(_, value)| !value.is_null())
                        .map(|(key, value)| {
                            let text = match value {
                                Value::String(text) => text.clone(),
                                other => other.to_string(),
                            };
                            (key.clone(), text)
                        })
                        .collect()
                })
                .unwrap_or_default();
            request = request.query(&pairs);
        }

        let response = match request.send().await {
            Ok(response) => response,
            Err(err) if retry_count < 2 => {
                let wait_ms = 1500 * (retry_count as u64 + 1);
                tracing::warn!(endpoint, retry = retry_count + 1, wait_ms, error = %err, "Transient CJ network error, retrying");
                tokio::time::sleep(Duration::from_millis(wait_ms)).await;
                return Box::pin(self.request_inner(
                    endpoint,
                    method,
                    data,
                    params,
                    retry_count + 1,
                ))
                .await;
            }
            Err(err) => {
                tracing::error!(endpoint, error = %err, "CJ API network call failed");
                return Err(ApiError::internal(format!(
                    "CJ API Error on {endpoint}: {err}"
                )));
            }
        };

        let status = response.status();
        let body: Value = response.json().await.map_err(|err| {
            ApiError::internal(format!("CJ API returned invalid JSON on {endpoint}: {err}"))
        })?;

        let code = body.get("code").and_then(Value::as_i64).unwrap_or(0);

        if [1600001, 1600002, 1600003].contains(&code) && retry_count < 2 {
            tracing::warn!(code, "CJ token expired or invalid, refreshing");
            let _ = self.get_access_token(true).await;
            return Box::pin(self.request_inner(endpoint, method, data, params, retry_count + 1))
                .await;
        }

        if code == 1600200 && retry_count < 3 {
            let wait_ms = 1200 * (retry_count as u64 + 1);
            tracing::warn!(
                endpoint,
                retry = retry_count + 1,
                wait_ms,
                "CJ QPS limit reached, waiting"
            );
            tokio::time::sleep(Duration::from_millis(wait_ms)).await;
            return Box::pin(self.request_inner(endpoint, method, data, params, retry_count + 1))
                .await;
        }

        if status == reqwest::StatusCode::TOO_MANY_REQUESTS && retry_count < 2 {
            let wait_ms = 1500 * (retry_count as u64 + 1);
            tracing::warn!(
                endpoint,
                retry = retry_count + 1,
                wait_ms,
                "CJ HTTP 429, retrying"
            );
            tokio::time::sleep(Duration::from_millis(wait_ms)).await;
            return Box::pin(self.request_inner(endpoint, method, data, params, retry_count + 1))
                .await;
        }

        if code == 1600014 {
            tracing::error!(
                "CRITICAL: CJ API access suspended (1600014). Reactivate the API store."
            );
        } else if code == 16900500 {
            tracing::warn!("CJ API daily points exhausted (16900500).");
        }

        Ok(body)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::{AppConfig, MemoryConfig, NodeEnv, OtpConfig, RateLimitConfig};
    use std::path::PathBuf;

    fn config_with_key(api_key: &str) -> AppConfig {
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
            cj_api_key: api_key.into(),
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
    fn sandbox_detection_matches_node() {
        assert!(CjClient::new(&config_with_key("")).unwrap().is_sandbox());
        assert!(CjClient::new(&config_with_key("sample_abc"))
            .unwrap()
            .is_sandbox());
        assert!(CjClient::new(&config_with_key("dev_abc"))
            .unwrap()
            .is_sandbox());
        assert!(!CjClient::new(&config_with_key("live_abc"))
            .unwrap()
            .is_sandbox());
    }

    #[tokio::test]
    async fn sandbox_token_is_stable() {
        let client = CjClient::new(&config_with_key("")).unwrap();
        assert_eq!(client.get_access_token(false).await.unwrap(), SANDBOX_TOKEN);
    }

    #[tokio::test]
    async fn sandbox_request_returns_mock() {
        let client = CjClient::new(&config_with_key("")).unwrap();
        let body = client
            .request("/product/listV2", reqwest::Method::GET, None, None)
            .await
            .unwrap();
        assert_eq!(body["data"]["total"], 0);
    }
}
