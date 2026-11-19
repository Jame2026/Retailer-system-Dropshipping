//! Database access.
//!
//! Two stores exist and must not be confused:
//!
//! * **Application store** — PostgreSQL, schema ported from
//!   `server/prisma/schema.prisma` into `migrations/0001_init.sql`.
//! * **Memory store** — SQLite holding a *derived* index of Markdown files.
//!   Disposable; rebuilt from `MEMORY_ROOT` on every boot.

use std::path::Path;
use std::time::Duration;

use sqlx::postgres::{PgConnectOptions, PgPoolOptions};
use sqlx::sqlite::{SqliteConnectOptions, SqliteJournalMode, SqlitePoolOptions, SqliteSynchronous};
use sqlx::{PgPool, SqlitePool};

use crate::error::ApiError;

const MEMORY_SCHEMA: &str = r#"
CREATE TABLE IF NOT EXISTS memory (
  id            TEXT PRIMARY KEY,
  path          TEXT NOT NULL UNIQUE,
  kind          TEXT NOT NULL,
  name          TEXT NOT NULL,
  description   TEXT NOT NULL,
  tags          TEXT NOT NULL DEFAULT '[]',
  content_hash  TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  deleted_at    TEXT
);
CREATE INDEX IF NOT EXISTS idx_memory_kind ON memory(kind);
CREATE INDEX IF NOT EXISTS idx_memory_updated ON memory(updated_at DESC);
CREATE VIRTUAL TABLE IF NOT EXISTS memory_fts USING fts5(
  id UNINDEXED, name, description, body, tags,
  tokenize = 'porter unicode61'
);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
"#;

/// Connects to PostgreSQL. Mirrors `server/server.ts` retry behavior: up to 5
/// attempts, 1.5s apart, so a cold database container does not crash boot.
pub async fn connect_postgres(database_url: &str) -> Result<PgPool, ApiError> {
    let options: PgConnectOptions = database_url
        .parse()
        .map_err(|err| ApiError::internal(format!("invalid DATABASE_URL: {err}")))?;

    let pool = PgPoolOptions::new()
        .max_connections(10)
        .acquire_timeout(Duration::from_secs(10))
        .connect_with(options)
        .await;

    match pool {
        Ok(pool) => Ok(pool),
        Err(first_error) => {
            tracing::warn!(error = %first_error, "Postgres not ready, retrying");
            for attempt in 2..=5 {
                tokio::time::sleep(Duration::from_millis(1500)).await;
                match PgPoolOptions::new()
                    .max_connections(10)
                    .acquire_timeout(Duration::from_secs(10))
                    .connect(database_url)
                    .await
                {
                    Ok(pool) => {
                        tracing::info!(attempt, "connected to PostgreSQL");
                        return Ok(pool);
                    }
                    Err(err) => {
                        tracing::warn!(attempt, error = %err, "waiting for database to be ready");
                    }
                }
            }
            Err(ApiError::internal(format!(
                "could not connect to PostgreSQL: {first_error}"
            )))
        }
    }
}

/// Applies `migrations/*.sql` in filename order (sqlx's migrator).
pub async fn run_migrations(pool: &PgPool) -> Result<(), ApiError> {
    sqlx::migrate!("./migrations")
        .run(pool)
        .await
        .map_err(|err| ApiError::internal(format!("migration failed: {err}")))
}

/// Opens the derived SQLite memory index, creating file and schema when missing.
pub async fn init_memory_pool(db_path: &Path) -> Result<SqlitePool, ApiError> {
    if let Some(parent) = db_path.parent() {
        if !parent.as_os_str().is_empty() {
            tokio::fs::create_dir_all(parent).await?;
        }
    }

    let options = SqliteConnectOptions::new()
        .filename(db_path)
        .create_if_missing(true)
        .journal_mode(SqliteJournalMode::Wal)
        .synchronous(SqliteSynchronous::Normal)
        .busy_timeout(Duration::from_secs(5))
        .foreign_keys(true);

    let pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(options)
        .await?;

    for statement in MEMORY_SCHEMA.split(';') {
        let sql = statement.trim();
        if !sql.is_empty() {
            sqlx::query(sql).execute(&pool).await?;
        }
    }

    Ok(pool)
}
