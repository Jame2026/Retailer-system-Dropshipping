//! Feature modules, ported one HTTP surface at a time from `server/`.
//!
//! Route table is identical to `server/routes/index.ts`:
//! `/api/auth`, `/api/orders`, `/api/catalog`, `/api/sourcing`,
//! `/api/shipping`, `/api/coupons`, `/api/reviews`, `/webhooks/cj`, `/health`.

use std::net::SocketAddr;
use std::sync::Arc;

use axum::extract::{ConnectInfo, Request, State};
use axum::http::StatusCode;
use axum::middleware::{self, Next};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use serde_json::json;
use sqlx::PgPool;

use crate::config::AppConfig;
use crate::error::ApiError;
use crate::integrations::suppliers::cj::CjClient;
use crate::integrations::suppliers::zendrop::ZendropClient;
use crate::middleware::rate_limit::RateLimiter;
use crate::modules::auth::admin::AdminService;
use crate::modules::auth::settings::SettingsService;
use crate::modules::memory::MemoryState;
use crate::modules::products::pricing::PricingService;

pub mod auth;
pub mod catalog;
pub mod coupons;
pub mod inventory;
pub mod memory;
pub mod orders;
pub mod payments;
pub mod products;
pub mod reviews;
pub mod shipments;
pub mod shipping;
pub mod sourcing;
pub mod suppliers;

/// Shared application state. `pg` is `None` only when `SKIP_DB=true`.
#[derive(Clone)]
pub struct AppState {
    pub config: Arc<AppConfig>,
    pub pg: Option<Arc<PgPool>>,
    pub memory: MemoryState,
    pub cj: Arc<CjClient>,
    pub zendrop: Arc<ZendropClient>,
    pub pricing: Arc<PricingService>,
    pub settings: Arc<SettingsService>,
    pub admin: Arc<AdminService>,
    pub limiter: Arc<RateLimiter>,
}

impl AppState {
    /// Returns the Postgres pool or a 503 when the server runs without a DB.
    pub fn db(&self) -> Result<&PgPool, ApiError> {
        self.pg.as_deref().ok_or_else(|| {
            ApiError::ServiceUnavailable("database is not configured on this server".to_string())
        })
    }

    /// Current dynamic settings, falling back to env defaults without a DB.
    pub async fn current_settings(&self) -> crate::modules::auth::settings::AppSettings {
        match self.pg.as_deref() {
            Some(pool) => self.settings.get_all(pool, &self.config).await,
            None => crate::modules::auth::settings::defaults_for(&self.config),
        }
    }
}

pub fn api_router(state: AppState) -> Router {
    // The memory router is already `Router<()>` (its state is baked in), so
    // finalize the application router first and then merge.
    let memory_router = memory::router(state.memory.clone());

    let api = Router::new()
        .nest("/auth", auth::router())
        .nest("/orders", orders::router())
        .nest("/catalog", catalog::router())
        .nest("/sourcing", sourcing::router())
        .nest("/shipping", shipping::router())
        .nest("/coupons", coupons::router())
        .nest("/reviews", reviews::router())
        .layer(middleware::from_fn_with_state(
            state.clone(),
            api_rate_limit,
        ));

    Router::new()
        .route("/health", get(health))
        .nest("/api", api)
        .merge(orders::webhook::router())
        .fallback(not_found)
        .with_state(state)
        .merge(memory_router)
}

/// Port of the `GET /health` handler in `server/routes/index.ts`.
async fn health() -> Response {
    Json(json!({
        "status": "healthy",
        "timestamp": chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true),
        "service": "Retailer Dropshipping Backend",
    }))
    .into_response()
}

/// `router.use('/api', apiLimiter)` from `server/routes/index.ts`.
async fn api_rate_limit(
    State(state): State<AppState>,
    request: Request,
    next: Next,
) -> Result<Response, ApiError> {
    let settings = state.current_settings().await;
    let window = std::time::Duration::from_secs(settings.rate_limit_api_window_sec);
    let key = client_ip(&request);

    state
        .limiter
        .check_and_record("api", &key, window, settings.rate_limit_api_max)?;

    Ok(next.run(request).await)
}

/// Express `req.ip` with trust proxy disabled: the socket address.
pub fn client_ip(request: &Request) -> String {
    request
        .extensions()
        .get::<ConnectInfo<SocketAddr>>()
        .map(|connect_info| connect_info.0.ip().to_string())
        .unwrap_or_else(|| "unknown".to_string())
}

/// Port of the Express 404 fallback in `server/app.ts` (`req.originalUrl`
/// includes the query string).
async fn not_found(request: axum::extract::Request) -> Response {
    let original_url = request
        .uri()
        .path_and_query()
        .map(|value| value.as_str())
        .unwrap_or_else(|| request.uri().path());

    let message = format!("Route not found: {} {}", request.method(), original_url);

    (
        StatusCode::NOT_FOUND,
        Json(json!({ "success": false, "error": message })),
    )
        .into_response()
}
