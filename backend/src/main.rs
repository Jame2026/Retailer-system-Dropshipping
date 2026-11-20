use std::net::SocketAddr;
use std::sync::atomic::Ordering;
use std::sync::Arc;

use tokio::sync::Mutex;

use backend::config::{self, AppConfig};
use backend::database;
use backend::integrations::suppliers::cj::CjClient;
use backend::integrations::suppliers::zendrop::ZendropClient;
use backend::jobs;
use backend::middleware::rate_limit::RateLimiter;
use backend::modules;
use backend::modules::auth::admin::AdminService;
use backend::modules::auth::settings::SettingsService;
use backend::modules::memory::{self, MemoryState};
use backend::modules::products::pricing::PricingService;
use backend::IS_PRODUCTION;

/// Express `express.json({ limit: "1mb" })`.
const JSON_BODY_LIMIT: usize = 1024 * 1024;

#[tokio::main]
async fn main() {
    // Prefer `.env` in the working directory. The root npm scripts run cargo
    // from the repository root, where no `.env` exists, so fall back to the
    // crate directory (`backend/.env`). Mirrors `bin/seed.rs`.
    if dotenvy::dotenv().is_err() {
        let _ = dotenvy::from_path(concat!(env!("CARGO_MANIFEST_DIR"), "/.env"));
    }

    let config = match AppConfig::from_env() {
        Ok(config) => config,
        Err(error) => {
            eprintln!("{error}");
            std::process::exit(1);
        }
    };

    IS_PRODUCTION.store(config.env.is_production(), Ordering::Relaxed);
    config::init_tracing(config.env);

    if let Err(error) = run(config).await {
        tracing::error!(error = %error, "failed to start server");
        std::process::exit(1);
    }
}

async fn run(config: AppConfig) -> Result<(), Box<dyn std::error::Error>> {
    // --- application database (PostgreSQL) ---------------------------------
    let pg = if std::env::var("SKIP_DB").ok().as_deref() == Some("true") {
        tracing::warn!("SKIP_DB=true — running without PostgreSQL; DB-backed routes will fail");
        None
    } else {
        let pool = database::connect_postgres(&config.database_url)
            .await
            .map_err(|error| error.to_string())?;
        database::run_migrations(&pool)
            .await
            .map_err(|error| error.to_string())?;
        tracing::info!("connected to PostgreSQL and applied migrations");
        Some(Arc::new(pool))
    };

    // --- durable memory store (Markdown + derived SQLite) -------------------
    tokio::fs::create_dir_all(&config.memory.root).await?;
    let memory_root = tokio::fs::canonicalize(&config.memory.root).await?;
    let memory_pool = database::init_memory_pool(&config.memory.db_path)
        .await
        .map_err(|error| error.to_string())?;

    let stats = memory::reindex(&memory_pool, &memory_root)
        .await
        .map_err(|error| error.to_string())?;
    tracing::info!(
        indexed = stats.indexed,
        unchanged = stats.unchanged,
        skipped = stats.skipped,
        removed = stats.removed,
        "memory index ready"
    );

    let memory_state = MemoryState {
        pool: memory_pool,
        root: memory_root,
        admin_token: config.memory.admin_token.clone(),
        write_lock: Arc::new(Mutex::new(())),
    };

    // --- suppliers + pricing ------------------------------------------------
    let cj = Arc::new(CjClient::new(&config).map_err(|error| format!("CJ client: {error}"))?);
    let zendrop =
        Arc::new(ZendropClient::new(&config).map_err(|error| format!("Zendrop client: {error}"))?);
    let pricing = Arc::new(PricingService::new());
    if let Some(pool) = pg.as_deref() {
        pricing.initialize(pool).await;
    }

    let state = modules::AppState {
        config: Arc::new(config.clone()),
        pg,
        memory: memory_state,
        cj,
        zendrop,
        pricing,
        settings: Arc::new(SettingsService::new()),
        admin: Arc::new(AdminService::new()),
        limiter: Arc::new(RateLimiter::new()),
    };

    let app = modules::api_router(state.clone())
        .layer(tower_http::trace::TraceLayer::new_for_http())
        .layer(tower_http::limit::RequestBodyLimitLayer::new(
            JSON_BODY_LIMIT,
        ))
        .layer(tower_http::cors::CorsLayer::permissive());

    // Background loops run in-process, replacing `server/worker.ts`.
    jobs::spawn(state);

    let address: SocketAddr = format!("{}:{}", config.host, config.port)
        .parse()
        .map_err(|error| format!("invalid bind address: {error}"))?;
    let listener = tokio::net::TcpListener::bind(address).await?;

    tracing::info!(
        env = config.env.as_str(),
        "{} listening on http://{}",
        env!("CARGO_PKG_NAME"),
        address
    );

    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .with_graceful_shutdown(shutdown_signal())
    .await?;

    tracing::info!("server stopped");
    Ok(())
}

async fn shutdown_signal() {
    let ctrl_c = async {
        tokio::signal::ctrl_c()
            .await
            .expect("failed to install Ctrl+C handler");
    };

    #[cfg(unix)]
    let terminate = async {
        tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
            .expect("failed to install SIGTERM handler")
            .recv()
            .await;
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
}
