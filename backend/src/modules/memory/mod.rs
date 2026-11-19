//! Durable agent memory: Markdown files are canonical, SQLite is a derived,
//! rebuildable search index.
//!
//! Deliberately independent of the application's PostgreSQL schema: business
//! data stays in Postgres, memories stay on disk.

mod indexer;
mod markdown;
mod routes;
mod state;

use std::path::Path;

use axum::Router;
use sqlx::SqlitePool;

pub use indexer::ReindexStats;
pub use state::MemoryState;

use crate::error::ApiError;

pub fn router(state: MemoryState) -> Router {
    routes::router(state)
}

/// Rebuilds the SQLite index from the Markdown tree. Safe to call on every boot.
pub async fn reindex(pool: &SqlitePool, root: &Path) -> Result<ReindexStats, ApiError> {
    indexer::reindex(pool, root).await
}

/// RFC 3339 timestamp used by health checks and memory frontmatter.
pub fn now_rfc3339() -> String {
    markdown::now_rfc3339()
}
