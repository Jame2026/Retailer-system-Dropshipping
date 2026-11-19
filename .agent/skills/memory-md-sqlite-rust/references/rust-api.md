# Rust API implementation (Axum + SQLite + Markdown)

A complete, minimal service that implements the architecture in `architecture.md`.
Copy these files into a new `memory-api/` crate and adjust the memory root/DB paths.

> Compilation note: this code targets stable Rust with Axum 0.8. SQLite must be built
> with FTS5. sqlx's bundled SQLite includes it; if you link the system SQLite, build with
> `SQLITE_ENABLE_FTS5`. Verify with `cargo test` and the checklist in `SKILL.md` — do not
> assume it builds in an environment without a Rust toolchain.

## Cargo.toml

```toml
[package]
name = "memory-api"
version = "0.1.0"
edition = "2021"

[dependencies]
axum = "0.8"
tokio = { version = "1.40", features = ["full"] }
tower = "0.5"
tower-http = { version = "0.6", features = ["trace", "cors", "limit"] }
serde = { version = "1", features = ["derive"] }
serde_json = "1"
serde_yaml = "0.9"
sqlx = { version = "0.8", features = ["runtime-tokio", "sqlite"] }
uuid = { version = "1", features = ["v4", "serde"] }
chrono = { version = "0.4", features = ["serde"] }
thiserror = "2"
tracing = "0.1"
tracing-subscriber = { version = "0.3", features = ["env-filter"] }
walkdir = "2"
sha2 = "0.10"
hex = "0.4"
dotenvy = "0.15"

[dev-dependencies]
http-body-util = "0.1"
tower = { version = "0.5", features = ["util"] }
tempfile = "3"
```

## Layout

```
memory-api/
  Cargo.toml
  .env.example
  src/
    lib.rs        # module exports (so integration tests can import)
    main.rs       # config → pool → reindex → serve
    config.rs
    error.rs
    db.rs
    markdown.rs
    indexer.rs
    routes.rs
  tests/
    api.rs
```

## src/lib.rs

```rust
pub mod config;
pub mod db;
pub mod error;
pub mod indexer;
pub mod markdown;
pub mod routes;
```

## .env.example

```dotenv
MEMORY_PORT=4100
MEMORY_ROOT=./memory
MEMORY_DB=./memory.db
MEMORY_ADMIN_TOKEN=change-me
MEMORY_MAX_BODY_BYTES=262144
RUST_LOG=memory_api=info,tower_http=info
```

## src/config.rs

```rust
use std::path::PathBuf;

#[derive(Debug, Clone)]
pub struct Config {
    pub port: u16,
    pub root: PathBuf,
    pub db_path: PathBuf,
    pub admin_token: Option<String>,
    pub max_body_bytes: usize,
}

impl Config {
    pub fn from_env() -> Self {
        let port = std::env::var("MEMORY_PORT")
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(4100);
        let root = PathBuf::from(std::env::var("MEMORY_ROOT").unwrap_or_else(|_| "./memory".into()));
        let db_path =
            PathBuf::from(std::env::var("MEMORY_DB").unwrap_or_else(|_| "./memory.db".into()));
        let admin_token = std::env::var("MEMORY_ADMIN_TOKEN")
            .ok()
            .filter(|v| !v.trim().is_empty());
        let max_body_bytes = std::env::var("MEMORY_MAX_BODY_BYTES")
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(256 * 1024);

        Self { port, root, db_path, admin_token, max_body_bytes }
    }
}
```

## src/error.rs

One error type implementing `IntoResponse`, returning the repo's `{ success, error }` envelope.

```rust
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde_json::json;

#[derive(Debug, thiserror::Error)]
pub enum ApiError {
    #[error("{0}")]
    BadRequest(String),
    #[error("memory not found")]
    NotFound,
    #[error("conflict: {0}")]
    Conflict(String),
    #[error("authentication required")]
    Unauthorized,
    #[error(transparent)]
    Db(#[from] sqlx::Error),
    #[error(transparent)]
    Io(#[from] std::io::Error),
    #[error(transparent)]
    Yaml(#[from] serde_yaml::Error),
    #[error(transparent)]
    Json(#[from] serde_json::Error),
    #[error("{0}")]
    Internal(String),
}

impl ApiError {
    pub fn bad(message: impl Into<String>) -> Self {
        Self::BadRequest(message.into())
    }

    pub fn internal(message: impl Into<String>) -> Self {
        Self::Internal(message.into())
    }

    fn status_and_message(&self) -> (StatusCode, String) {
        match self {
            Self::BadRequest(message) => (StatusCode::BAD_REQUEST, message.clone()),
            Self::NotFound => (StatusCode::NOT_FOUND, "memory not found".into()),
            Self::Conflict(message) => (StatusCode::CONFLICT, message.clone()),
            Self::Unauthorized => (StatusCode::UNAUTHORIZED, "authentication required".into()),
            other => {
                tracing::error!(error = %other, "memory API internal error");
                (StatusCode::INTERNAL_SERVER_ERROR, "internal server error".into())
            }
        }
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let (status, message) = self.status_and_message();
        (status, Json(json!({ "success": false, "error": message }))).into_response()
    }
}
```

## src/db.rs

```rust
use std::time::Duration;

use sqlx::sqlite::{SqliteConnectOptions, SqliteJournalMode, SqlitePoolOptions, SqliteSynchronous};
use sqlx::SqlitePool;

use crate::error::ApiError;

const SCHEMA: &str = r#"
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

pub async fn init_pool(db_path: &std::path::Path) -> Result<SqlitePool, ApiError> {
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

    for statement in SCHEMA.split(';') {
        let sql = statement.trim();
        if !sql.is_empty() {
            sqlx::query(sql).execute(&pool).await?;
        }
    }

    Ok(pool)
}
```

## src/markdown.rs

Parsing, rendering, validation, slug/path safety, and atomic writes.

```rust
use std::path::{Component, Path, PathBuf};

use chrono::{SecondsFormat, Utc};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use uuid::Uuid;

use crate::error::ApiError;

pub const ALLOWED_KINDS: [&str; 4] = ["user", "feedback", "project", "reference"];
pub const MAX_NAME: usize = 120;
pub const MAX_DESCRIPTION: usize = 300;
pub const MAX_BODY: usize = 256 * 1024;
pub const MAX_TAGS: usize = 20;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Frontmatter {
    pub id: String,
    pub name: String,
    pub description: String,
    #[serde(rename = "type")]
    pub kind: String,
    #[serde(default)]
    pub tags: Vec<String>,
    pub created_at: String,
    pub updated_at: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub source: Option<String>,
}

#[derive(Debug, Clone)]
pub struct MemoryRecord {
    pub frontmatter: Frontmatter,
    pub body: String,
    pub hash: String,
}

impl MemoryRecord {
    pub fn new(
        kind: String,
        name: String,
        description: String,
        tags: Vec<String>,
        body: String,
        source: Option<String>,
    ) -> Result<Self, ApiError> {
        let now = now_rfc3339();
        let frontmatter = Frontmatter {
            id: Uuid::new_v4().to_string(),
            name,
            description,
            kind,
            tags,
            created_at: now.clone(),
            updated_at: now,
            source,
        };
        Self::from_parts(frontmatter, body)
    }

    pub fn from_parts(frontmatter: Frontmatter, body: String) -> Result<Self, ApiError> {
        validate_frontmatter(&frontmatter)?;
        if body.len() > MAX_BODY {
            return Err(ApiError::bad(format!("body exceeds {MAX_BODY} bytes")));
        }
        let hash = hash_bytes(render(&frontmatter, &body)?.as_bytes());
        Ok(Self { frontmatter, body, hash })
    }
}

pub fn now_rfc3339() -> String {
    Utc::now().to_rfc3339_opts(SecondsFormat::Secs, true)
}

pub fn validate_frontmatter(frontmatter: &Frontmatter) -> Result<(), ApiError> {
    if !ALLOWED_KINDS.contains(&frontmatter.kind.as_str()) {
        return Err(ApiError::bad(format!(
            "type must be one of {ALLOWED_KINDS:?}"
        )));
    }
    let name = frontmatter.name.trim();
    if name.is_empty() || name.len() > MAX_NAME {
        return Err(ApiError::bad(format!("name must be 1..={MAX_NAME} chars")));
    }
    if frontmatter.description.trim().is_empty() || frontmatter.description.len() > MAX_DESCRIPTION
    {
        return Err(ApiError::bad(format!(
            "description must be 1..={MAX_DESCRIPTION} chars"
        )));
    }
    if frontmatter.tags.len() > MAX_TAGS {
        return Err(ApiError::bad(format!("at most {MAX_TAGS} tags")));
    }
    if frontmatter
        .tags
        .iter()
        .any(|tag| tag.trim().is_empty() || tag.len() > 40)
    {
        return Err(ApiError::bad("tags must be 1..=40 chars and non-empty"));
    }
    Ok(())
}

pub fn render(frontmatter: &Frontmatter, body: &str) -> Result<String, ApiError> {
    let yaml = serde_yaml::to_string(frontmatter)?;
    Ok(format!("---\n{}---\n\n{}\n", yaml, body.trim_end()))
}

pub fn parse(raw: &str) -> Result<(Frontmatter, String), ApiError> {
    let text = raw.strip_prefix('\u{feff}').unwrap_or(raw);
    let rest = text
        .strip_prefix("---")
        .ok_or_else(|| ApiError::bad("missing YAML frontmatter"))?;
    let rest = rest
        .strip_prefix('\n')
        .or_else(|| rest.strip_prefix("\r\n"))
        .ok_or_else(|| ApiError::bad("frontmatter delimiter must be on its own line"))?;

    let (yaml, after) = split_closing(rest)?;
    let frontmatter: Frontmatter = serde_yaml::from_str(yaml)?;
    validate_frontmatter(&frontmatter)?;

    let body = after
        .trim_start_matches(|c| c == '\r' || c == '\n')
        .to_string();
    Ok((frontmatter, body))
}

fn split_closing(rest: &str) -> Result<(&str, &str), ApiError> {
    let mut offset = 0usize;
    for line in rest.split_inclusive('\n') {
        let bare = line.trim_end_matches(|c| c == '\r' || c == '\n');
        if bare == "---" {
            return Ok((&rest[..offset], &rest[offset + line.len()..]));
        }
        offset += line.len();
    }
    Err(ApiError::bad("unterminated YAML frontmatter"))
}

pub fn hash_bytes(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    hex::encode(hasher.finalize())
}

pub fn slugify(name: &str) -> String {
    let mut out = String::new();
    let mut last_dash = false;
    for ch in name.chars().flat_map(|c| c.to_lowercase()) {
        if ch.is_ascii_alphanumeric() {
            out.push(ch);
            last_dash = false;
        } else if !last_dash && !out.is_empty() {
            out.push('-');
            last_dash = true;
        }
    }
    let mut slug: String = out.trim_matches('-').chars().take(64).collect();
    while slug.ends_with('-') {
        slug.pop();
    }
    if slug.is_empty() {
        "memory".to_string()
    } else {
        slug
    }
}

pub fn relative_path(kind: &str, slug: &str) -> String {
    format!("{kind}/{slug}.md")
}

pub fn safe_join(root: &Path, relative: &str) -> Result<PathBuf, ApiError> {
    if relative.is_empty() || relative.starts_with('/') || relative.starts_with('\\') {
        return Err(ApiError::bad("invalid path"));
    }
    let relative_path = Path::new(relative);
    if relative_path.is_absolute()
        || relative_path.components().any(|component| {
            matches!(
                component,
                Component::ParentDir | Component::RootDir | Component::Prefix(_)
            )
        })
    {
        return Err(ApiError::bad("invalid path"));
    }
    if relative_path.extension().and_then(|ext| ext.to_str()) != Some("md") {
        return Err(ApiError::bad("memory files must end in .md"));
    }
    let joined = root.join(relative_path);
    if !joined.starts_with(root) {
        return Err(ApiError::bad("path escapes memory root"));
    }
    Ok(joined)
}

pub async fn write_atomic(path: &Path, contents: &str) -> Result<(), ApiError> {
    if let Some(parent) = path.parent() {
        tokio::fs::create_dir_all(parent).await?;
    }
    let file_name = path
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("memory");
    let temp = path.with_file_name(format!(".{file_name}.{}.tmp", Uuid::new_v4()));
    {
        use tokio::io::AsyncWriteExt;
        let mut file = tokio::fs::File::create(&temp).await?;
        file.write_all(contents.as_bytes()).await?;
        file.sync_all().await?;
    }
    if let Err(err) = tokio::fs::rename(&temp, path).await {
        let _ = tokio::fs::remove_file(&temp).await;
        return Err(err.into());
    }
    Ok(())
}
```

## src/indexer.rs

Metadata rows, FTS search, and the full reindex.

```rust
use std::collections::{HashMap, HashSet};
use std::path::Path;
use std::time::Instant;

use serde::Serialize;
use sqlx::{Row, SqlitePool};
use walkdir::WalkDir;

use crate::error::ApiError;
use crate::markdown::{self, MemoryRecord};

#[derive(Debug, Serialize)]
pub struct MemorySummary {
    pub id: String,
    pub path: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub name: String,
    pub description: String,
    pub tags: Vec<String>,
    pub created_at: String,
    pub updated_at: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub snippet: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct ReindexStats {
    pub indexed: usize,
    pub unchanged: usize,
    pub skipped: usize,
    pub removed: usize,
    pub duration_ms: u128,
}

pub async fn upsert(
    pool: &SqlitePool,
    record: &MemoryRecord,
    relative_path: &str,
) -> Result<(), ApiError> {
    let tags_json = serde_json::to_string(&record.frontmatter.tags)?;
    let mut transaction = pool.begin().await?;

    // If a file's frontmatter ID was edited externally, the path may still be
    // claimed by the old ID. Drop that stale row (and its FTS entry) first so
    // the UNIQUE(path) constraint cannot break a reindex.
    sqlx::query(
        "DELETE FROM memory_fts WHERE id IN (SELECT id FROM memory WHERE path = ? AND id <> ?)",
    )
    .bind(relative_path)
    .bind(&record.frontmatter.id)
    .execute(&mut *transaction)
    .await?;
    sqlx::query("DELETE FROM memory WHERE path = ? AND id <> ?")
        .bind(relative_path)
        .bind(&record.frontmatter.id)
        .execute(&mut *transaction)
        .await?;

    sqlx::query(
        r#"
        INSERT INTO memory
          (id, path, kind, name, description, tags, content_hash, created_at, updated_at, deleted_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
        ON CONFLICT(id) DO UPDATE SET
          path = excluded.path,
          kind = excluded.kind,
          name = excluded.name,
          description = excluded.description,
          tags = excluded.tags,
          content_hash = excluded.content_hash,
          updated_at = excluded.updated_at
        "#,
    )
    .bind(&record.frontmatter.id)
    .bind(relative_path)
    .bind(&record.frontmatter.kind)
    .bind(&record.frontmatter.name)
    .bind(&record.frontmatter.description)
    .bind(&tags_json)
    .bind(&record.hash)
    .bind(&record.frontmatter.created_at)
    .bind(&record.frontmatter.updated_at)
    .execute(&mut *transaction)
    .await?;

    sqlx::query("DELETE FROM memory_fts WHERE id = ?")
        .bind(&record.frontmatter.id)
        .execute(&mut *transaction)
        .await?;
    sqlx::query(
        "INSERT INTO memory_fts (id, name, description, body, tags) VALUES (?, ?, ?, ?, ?)",
    )
    .bind(&record.frontmatter.id)
    .bind(&record.frontmatter.name)
    .bind(&record.frontmatter.description)
    .bind(&record.body)
    .bind(&tags_json)
    .execute(&mut *transaction)
    .await?;

    transaction.commit().await?;
    Ok(())
}

pub async fn path_for_id(pool: &SqlitePool, id: &str) -> Result<String, ApiError> {
    sqlx::query_scalar::<_, String>(
        "SELECT path FROM memory WHERE id = ? AND deleted_at IS NULL",
    )
    .bind(id)
    .fetch_optional(pool)
    .await?
    .ok_or(ApiError::NotFound)
}

pub async fn delete_index(pool: &SqlitePool, id: &str) -> Result<(), ApiError> {
    let mut transaction = pool.begin().await?;
    sqlx::query("DELETE FROM memory_fts WHERE id = ?")
        .bind(id)
        .execute(&mut *transaction)
        .await?;
    sqlx::query("DELETE FROM memory WHERE id = ?")
        .bind(id)
        .execute(&mut *transaction)
        .await?;
    transaction.commit().await?;
    Ok(())
}

pub async fn list(
    pool: &SqlitePool,
    kind: Option<&str>,
    limit: i64,
    offset: i64,
) -> Result<Vec<MemorySummary>, ApiError> {
    if let Some(kind) = kind {
        if !markdown::ALLOWED_KINDS.contains(&kind) {
            return Err(ApiError::bad("invalid type filter"));
        }
    }

    const COLUMNS: &str =
        "id, path, kind, name, description, tags, created_at, updated_at FROM memory";
    let rows = if let Some(kind) = kind {
        let sql = format!(
            "SELECT {COLUMNS} WHERE deleted_at IS NULL AND kind = ? ORDER BY updated_at DESC LIMIT ? OFFSET ?"
        );
        sqlx::query(&sql)
            .bind(kind)
            .bind(limit)
            .bind(offset)
            .fetch_all(pool)
            .await?
    } else {
        let sql = format!(
            "SELECT {COLUMNS} WHERE deleted_at IS NULL ORDER BY updated_at DESC LIMIT ? OFFSET ?"
        );
        sqlx::query(&sql)
            .bind(limit)
            .bind(offset)
            .fetch_all(pool)
            .await?
    };

    rows.into_iter().map(row_to_summary).collect()
}

pub fn sanitize_fts_query(input: &str) -> Option<String> {
    let tokens: Vec<String> = input
        .split_whitespace()
        .map(|token| {
            token
                .chars()
                .filter(|ch| ch.is_ascii_alphanumeric() || *ch == '_')
                .collect::<String>()
        })
        .filter(|token| !token.is_empty())
        .map(|token| format!("\"{}\"", token.replace('"', "\"\"")))
        .collect();

    if tokens.is_empty() {
        None
    } else {
        Some(tokens.join(" AND "))
    }
}

pub async fn search(
    pool: &SqlitePool,
    query: &str,
    limit: i64,
    offset: i64,
) -> Result<Vec<MemorySummary>, ApiError> {
    let Some(match_query) = sanitize_fts_query(query) else {
        return Ok(Vec::new());
    };

    let rows = sqlx::query(
        r#"
        SELECT m.id, m.path, m.kind, m.name, m.description, m.tags,
               m.created_at, m.updated_at,
               snippet(memory_fts, 3, '[', ']', '...', 12) AS snippet
        FROM memory_fts
        JOIN memory m ON m.id = memory_fts.id
        WHERE memory_fts MATCH ? AND m.deleted_at IS NULL
        ORDER BY rank
        LIMIT ? OFFSET ?
        "#,
    )
    .bind(match_query)
    .bind(limit)
    .bind(offset)
    .fetch_all(pool)
    .await?;

    let mut results = Vec::with_capacity(rows.len());
    for row in rows {
        let snippet: Option<String> = row.try_get("snippet").ok().flatten();
        let mut summary = row_to_summary(row)?;
        summary.snippet = snippet;
        results.push(summary);
    }
    Ok(results)
}

fn row_to_summary(row: sqlx::sqlite::SqliteRow) -> Result<MemorySummary, ApiError> {
    let tags_json: String = row.try_get("tags")?;
    let tags: Vec<String> = serde_json::from_str(&tags_json).unwrap_or_default();
    Ok(MemorySummary {
        id: row.try_get("id")?,
        path: row.try_get("path")?,
        kind: row.try_get("kind")?,
        name: row.try_get("name")?,
        description: row.try_get("description")?,
        tags,
        created_at: row.try_get("created_at")?,
        updated_at: row.try_get("updated_at")?,
        snippet: None,
    })
}

pub async fn reindex(pool: &SqlitePool, root: &Path) -> Result<ReindexStats, ApiError> {
    let started = Instant::now();
    let mut seen: HashSet<String> = HashSet::new();
    let mut indexed = 0usize;
    let mut unchanged = 0usize;
    let mut skipped = 0usize;

    let existing_rows: Vec<(String, String, String)> =
        sqlx::query_as("SELECT id, path, content_hash FROM memory")
            .fetch_all(pool)
            .await?;
    let existing: HashMap<String, (String, String)> = existing_rows
        .into_iter()
        .map(|(id, path, hash)| (id, (path, hash)))
        .collect();

    for entry in WalkDir::new(root)
        .follow_links(false)
        .into_iter()
        .filter_map(Result::ok)
    {
        if !entry.file_type().is_file() {
            continue;
        }
        let path = entry.path();
        if path.extension().and_then(|ext| ext.to_str()) != Some("md") {
            continue;
        }

        let raw = match tokio::fs::read_to_string(path).await {
            Ok(raw) => raw,
            Err(err) => {
                tracing::warn!(%err, path = %path.display(), "skip unreadable memory file");
                skipped += 1;
                continue;
            }
        };
        let (frontmatter, body) = match markdown::parse(&raw) {
            Ok(parsed) => parsed,
            Err(err) => {
                tracing::warn!(%err, path = %path.display(), "skip malformed memory file");
                skipped += 1;
                continue;
            }
        };
        let record = match MemoryRecord::from_parts(frontmatter, body) {
            Ok(record) => record,
            Err(err) => {
                tracing::warn!(%err, path = %path.display(), "skip invalid memory file");
                skipped += 1;
                continue;
            }
        };

        let relative = path
            .strip_prefix(root)
            .map_err(|_| ApiError::internal("file outside memory root"))?
            .to_string_lossy()
            .replace('\\', "/");

        let id = record.frontmatter.id.clone();
        if let Some((old_path, old_hash)) = existing.get(&id) {
            if old_path == &relative && old_hash == &record.hash {
                seen.insert(id);
                unchanged += 1;
                continue;
            }
        }

        seen.insert(id);
        upsert(pool, &record, &relative).await?;
        indexed += 1;
    }

    let mut removed = 0usize;
    for id in existing.keys() {
        if !seen.contains(id) {
            delete_index(pool, id).await?;
            removed += 1;
        }
    }

    sqlx::query(
        "INSERT INTO meta (key, value) VALUES ('last_full_reindex', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    )
    .bind(markdown::now_rfc3339())
    .execute(pool)
    .await?;

    Ok(ReindexStats {
        indexed,
        unchanged,
        skipped,
        removed,
        duration_ms: started.elapsed().as_millis(),
    })
}
```

## src/routes.rs

```rust
use std::path::{Path as FsPath, PathBuf};
use std::sync::Arc;

use axum::extract::{Path as UrlPath, Query, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::IntoResponse;
use axum::routing::{get, post};
use axum::{Json, Router};
use serde::Deserialize;
use serde_json::{json, Value};
use tokio::sync::Mutex;
use uuid::Uuid;

use crate::error::ApiError;
use crate::indexer;
use crate::markdown::{self, MemoryRecord};

#[derive(Clone)]
pub struct AppState {
    pub pool: sqlx::SqlitePool,
    pub root: PathBuf,
    pub admin_token: Option<String>,
    pub write_lock: Arc<Mutex<()>>,
}

pub fn router(state: AppState) -> Router {
    Router::new()
        .route("/health", get(health))
        .route(
            "/api/memory/memories",
            get(list_memories).post(create_memory),
        )
        .route(
            "/api/memory/memories/{id}",
            get(get_memory).put(update_memory).delete(delete_memory),
        )
        .route("/api/memory/admin/reindex", post(reindex))
        .with_state(state)
}

async fn health(State(state): State<AppState>) -> Result<Json<Value>, ApiError> {
    let indexed: i64 =
        sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM memory WHERE deleted_at IS NULL")
            .fetch_one(&state.pool)
            .await?;
    Ok(Json(json!({
        "success": true,
        "data": {
            "status": "healthy",
            "indexed": indexed,
            "timestamp": markdown::now_rfc3339()
        }
    })))
}

#[derive(Debug, Deserialize)]
pub struct ListQuery {
    #[serde(rename = "type")]
    pub kind: Option<String>,
    pub q: Option<String>,
    pub limit: Option<i64>,
    pub offset: Option<i64>,
}

async fn list_memories(
    State(state): State<AppState>,
    Query(query): Query<ListQuery>,
) -> Result<Json<Value>, ApiError> {
    let limit = query.limit.unwrap_or(50).clamp(1, 200);
    let offset = query.offset.unwrap_or(0).max(0);

    let items = match query
        .q
        .as_deref()
        .map(str::trim)
        .filter(|text| !text.is_empty())
    {
        Some(text) => indexer::search(&state.pool, text, limit, offset).await?,
        None => indexer::list(&state.pool, query.kind.as_deref(), limit, offset).await?,
    };

    Ok(Json(json!({
        "success": true,
        "data": { "items": items, "limit": limit, "offset": offset }
    })))
}

async fn get_memory(
    State(state): State<AppState>,
    UrlPath(id): UrlPath<String>,
) -> Result<Json<Value>, ApiError> {
    validate_id(&id)?;
    let relative = indexer::path_for_id(&state.pool, &id).await?;
    let path = markdown::safe_join(&state.root, &relative)?;
    let raw = tokio::fs::read_to_string(&path).await.map_err(|err| {
        if err.kind() == std::io::ErrorKind::NotFound {
            ApiError::NotFound
        } else {
            ApiError::Io(err)
        }
    })?;
    let (frontmatter, body) = markdown::parse(&raw)?;

    Ok(Json(json!({
        "success": true,
        "data": {
            "id": frontmatter.id,
            "path": relative,
            "type": frontmatter.kind,
            "name": frontmatter.name,
            "description": frontmatter.description,
            "tags": frontmatter.tags,
            "created_at": frontmatter.created_at,
            "updated_at": frontmatter.updated_at,
            "source": frontmatter.source,
            "body": body
        }
    })))
}

#[derive(Debug, Deserialize)]
pub struct CreateMemory {
    #[serde(rename = "type")]
    pub kind: String,
    pub name: String,
    pub description: String,
    #[serde(default)]
    pub tags: Vec<String>,
    pub body: String,
    pub source: Option<String>,
}

async fn create_memory(
    State(state): State<AppState>,
    Json(payload): Json<CreateMemory>,
) -> Result<impl IntoResponse, ApiError> {
    let tags = normalize_tags(payload.tags)?;
    let record = MemoryRecord::new(
        payload.kind,
        payload.name.trim().to_string(),
        payload.description.trim().to_string(),
        tags,
        payload.body,
        payload.source,
    )?;

    let _guard = state.write_lock.lock().await;
    let relative = allocate_path(&state.root, &record.frontmatter.kind, &record.frontmatter.name)?;
    let path = markdown::safe_join(&state.root, &relative)?;
    let rendered = markdown::render(&record.frontmatter, &record.body)?;
    markdown::write_atomic(&path, &rendered).await?;
    indexer::upsert(&state.pool, &record, &relative).await?;

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "success": true,
            "data": {
                "id": record.frontmatter.id,
                "path": relative,
                "type": record.frontmatter.kind,
                "name": record.frontmatter.name,
                "created_at": record.frontmatter.created_at,
                "updated_at": record.frontmatter.updated_at
            }
        })),
    ))
}

#[derive(Debug, Deserialize)]
pub struct UpdateMemory {
    pub name: Option<String>,
    pub description: Option<String>,
    pub tags: Option<Vec<String>>,
    pub body: Option<String>,
    pub source: Option<String>,
    pub slug: Option<String>,
}

async fn update_memory(
    State(state): State<AppState>,
    UrlPath(id): UrlPath<String>,
    Json(payload): Json<UpdateMemory>,
) -> Result<Json<Value>, ApiError> {
    validate_id(&id)?;
    let _guard = state.write_lock.lock().await;

    let old_relative = indexer::path_for_id(&state.pool, &id).await?;
    let old_path = markdown::safe_join(&state.root, &old_relative)?;
    let raw = tokio::fs::read_to_string(&old_path).await.map_err(|err| {
        if err.kind() == std::io::ErrorKind::NotFound {
            ApiError::NotFound
        } else {
            ApiError::Io(err)
        }
    })?;
    let (mut frontmatter, mut body) = markdown::parse(&raw)?;
    let original_name = frontmatter.name.clone();

    if let Some(name) = payload.name {
        frontmatter.name = name.trim().to_string();
    }
    if let Some(description) = payload.description {
        frontmatter.description = description.trim().to_string();
    }
    if let Some(tags) = payload.tags {
        frontmatter.tags = normalize_tags(tags)?;
    }
    if let Some(new_body) = payload.body {
        body = new_body;
    }
    if let Some(source) = payload.source {
        frontmatter.source = Some(source);
    }
    frontmatter.updated_at = markdown::now_rfc3339();

    let current_slug = FsPath::new(&old_relative)
        .file_stem()
        .and_then(|stem| stem.to_str())
        .unwrap_or("memory")
        .to_string();
    let new_slug = match payload.slug.as_deref() {
        Some(slug) => markdown::slugify(slug),
        None if frontmatter.name != original_name => markdown::slugify(&frontmatter.name),
        None => current_slug.clone(),
    };
    let new_relative = if new_slug == current_slug {
        old_relative.clone()
    } else {
        markdown::relative_path(&frontmatter.kind, &new_slug)
    };

    let record = MemoryRecord::from_parts(frontmatter, body)?;
    let new_path = markdown::safe_join(&state.root, &new_relative)?;

    if new_relative != old_relative {
        if new_path.exists() {
            return Err(ApiError::Conflict("target path already exists".into()));
        }
        if let Some(parent) = new_path.parent() {
            tokio::fs::create_dir_all(parent).await?;
        }
        tokio::fs::rename(&old_path, &new_path).await?;
    }

    let rendered = markdown::render(&record.frontmatter, &record.body)?;
    markdown::write_atomic(&new_path, &rendered).await?;
    indexer::upsert(&state.pool, &record, &new_relative).await?;

    Ok(Json(json!({
        "success": true,
        "data": {
            "id": record.frontmatter.id,
            "path": new_relative,
            "type": record.frontmatter.kind,
            "updated_at": record.frontmatter.updated_at
        }
    })))
}

async fn delete_memory(
    State(state): State<AppState>,
    UrlPath(id): UrlPath<String>,
) -> Result<Json<Value>, ApiError> {
    validate_id(&id)?;
    let _guard = state.write_lock.lock().await;

    let relative = indexer::path_for_id(&state.pool, &id).await?;
    let path = markdown::safe_join(&state.root, &relative)?;
    match tokio::fs::remove_file(&path).await {
        Ok(()) => {}
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => {}
        Err(err) => return Err(err.into()),
    }
    indexer::delete_index(&state.pool, &id).await?;

    Ok(Json(json!({
        "success": true,
        "data": { "id": id, "deleted": true }
    })))
}

async fn reindex(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<Value>, ApiError> {
    require_admin(&state, &headers)?;
    let stats = indexer::reindex(&state.pool, &state.root).await?;
    Ok(Json(json!({ "success": true, "data": stats })))
}

fn allocate_path(root: &FsPath, kind: &str, name: &str) -> Result<String, ApiError> {
    let slug = markdown::slugify(name);
    for attempt in 0..8 {
        let relative = if attempt == 0 {
            markdown::relative_path(kind, &slug)
        } else {
            let suffix = Uuid::new_v4().simple().to_string();
            markdown::relative_path(kind, &format!("{slug}-{}", &suffix[..8]))
        };
        if !markdown::safe_join(root, &relative)?.exists() {
            return Ok(relative);
        }
    }
    Err(ApiError::Conflict(
        "could not allocate a unique memory path".into(),
    ))
}

fn normalize_tags(tags: Vec<String>) -> Result<Vec<String>, ApiError> {
    if tags.len() > markdown::MAX_TAGS {
        return Err(ApiError::bad(format!(
            "at most {} tags",
            markdown::MAX_TAGS
        )));
    }
    let mut normalized = Vec::with_capacity(tags.len());
    for tag in tags {
        let tag = tag.trim().to_lowercase();
        if tag.is_empty() || tag.len() > 40 {
            return Err(ApiError::bad("tags must be 1..=40 chars"));
        }
        if !normalized.contains(&tag) {
            normalized.push(tag);
        }
    }
    Ok(normalized)
}

fn validate_id(id: &str) -> Result<(), ApiError> {
    let valid = !id.is_empty()
        && id.len() <= 64
        && id.chars().all(|ch| ch.is_ascii_hexdigit() || ch == '-');
    if valid {
        Ok(())
    } else {
        Err(ApiError::bad("invalid memory id"))
    }
}

fn require_admin(state: &AppState, headers: &HeaderMap) -> Result<(), ApiError> {
    let Some(expected) = state.admin_token.as_deref() else {
        return Ok(());
    };
    let provided = headers
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.strip_prefix("Bearer "));

    match provided {
        Some(token) if constant_time_eq(token.as_bytes(), expected.as_bytes()) => Ok(()),
        _ => Err(ApiError::Unauthorized),
    }
}

fn constant_time_eq(left: &[u8], right: &[u8]) -> bool {
    if left.len() != right.len() {
        return false;
    }
    let mut diff = 0u8;
    for (a, b) in left.iter().zip(right) {
        diff |= a ^ b;
    }
    diff == 0
}
```

## src/main.rs

```rust
use std::net::SocketAddr;
use std::sync::Arc;

use memory_api::config::Config;
use memory_api::db;
use memory_api::indexer;
use memory_api::routes::{router, AppState};
use tokio::sync::Mutex;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "memory_api=info,tower_http=info".into()),
        )
        .init();

    let config = Config::from_env();
    tokio::fs::create_dir_all(&config.root).await?;
    let root = tokio::fs::canonicalize(&config.root).await?;

    let pool = db::init_pool(&config.db_path).await?;

    // SQLite is derived: rebuild from Markdown on every boot so a missing or
    // stale index self-heals.
    let stats = indexer::reindex(&pool, &root).await?;
    tracing::info!(
        indexed = stats.indexed,
        unchanged = stats.unchanged,
        skipped = stats.skipped,
        removed = stats.removed,
        "memory index ready"
    );

    let state = AppState {
        pool,
        root,
        admin_token: config.admin_token.clone(),
        write_lock: Arc::new(Mutex::new(())),
    };

    let app = router(state)
        .layer(tower_http::trace::TraceLayer::new_for_http())
        .layer(tower_http::limit::RequestBodyLimitLayer::new(
            config.max_body_bytes + 64 * 1024,
        ))
        .layer(tower_http::cors::CorsLayer::permissive());

    let address = SocketAddr::from(([0, 0, 0, 0], config.port));
    let listener = tokio::net::TcpListener::bind(address).await?;
    tracing::info!("memory API listening on http://{address}");
    axum::serve(listener, app).await?;
    Ok(())
}
```

## Unit tests (add to the module files)

```rust
// src/markdown.rs
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slugify_basic() {
        assert_eq!(slugify("Hello, World!"), "hello-world");
        assert_eq!(slugify("   "), "memory");
        assert_eq!(slugify("A".repeat(100).as_str()).len(), 64);
    }

    #[test]
    fn frontmatter_round_trip() {
        let record = MemoryRecord::new(
            "project".into(),
            "Pricing rule".into(),
            "How markup is resolved".into(),
            vec!["orders".into()],
            "Body **text**".into(),
            None,
        )
        .unwrap();
        let rendered = render(&record.frontmatter, &record.body).unwrap();
        let (frontmatter, body) = parse(&rendered).unwrap();
        assert_eq!(frontmatter.id, record.frontmatter.id);
        assert_eq!(frontmatter.kind, "project");
        assert_eq!(body.trim(), "Body **text**");
    }

    #[test]
    fn rejects_path_traversal() {
        let root = std::path::Path::new("C:/srv/memory");
        assert!(safe_join(root, "../secret.md").is_err());
        assert!(safe_join(root, "user/ok.md").is_ok());
        assert!(safe_join(root, "user/ok.txt").is_err());
    }
}

// src/indexer.rs
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fts_query_is_neutralized() {
        assert_eq!(
            sanitize_fts_query("' OR 1=1 --"),
            Some("\"OR\" AND \"11\"".to_string())
        );
        assert_eq!(sanitize_fts_query("   "), None);
        assert_eq!(
            sanitize_fts_query("pricing rule"),
            Some("\"pricing\" AND \"rule\"".to_string())
        );
    }
}
```

## Integration test (tests/api.rs)

```rust
use std::sync::Arc;

use axum::body::Body;
use axum::http::{header, Request, StatusCode};
use http_body_util::BodyExt;
use memory_api::db;
use memory_api::routes::{router, AppState};
use tokio::sync::Mutex;
use tower::ServiceExt;

async fn test_app() -> (axum::Router, tempfile::TempDir) {
    let dir = tempfile::tempdir().unwrap();
    let root = dir.path().join("memory");
    tokio::fs::create_dir_all(&root).await.unwrap();
    let root = tokio::fs::canonicalize(&root).await.unwrap();
    let pool = db::init_pool(&dir.path().join("memory.db")).await.unwrap();
    let state = AppState {
        pool,
        root,
        admin_token: None,
        write_lock: Arc::new(Mutex::new(())),
    };
    (router(state), dir)
}

#[tokio::test]
async fn create_search_delete_roundtrip() {
    let (app, _dir) = test_app().await;

    let create = serde_json::json!({
        "type": "project",
        "name": "Search me",
        "description": "roundtrip",
        "tags": ["test"],
        "body": "unique needle"
    });
    let response = app
        .clone()
        .oneshot(
            Request::post("/api/memory/memories")
                .header(header::CONTENT_TYPE, "application/json")
                .body(Body::from(create.to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::CREATED);

    let response = app
        .clone()
        .oneshot(
            Request::get("/api/memory/memories?q=needle")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    let bytes = response.into_body().collect().await.unwrap().to_bytes();
    let json: serde_json::Value = serde_json::from_slice(&bytes).unwrap();
    assert_eq!(json["data"]["items"].as_array().unwrap().len(), 1);
}
```

## Run and verify

```bash
cd memory-api
cargo fmt
cargo clippy --all-targets -- -D warnings
cargo test
cp .env.example .env        # set MEMORY_ADMIN_TOKEN
cargo run
```

```bash
curl -s localhost:4100/health

curl -s -X POST localhost:4100/api/memory/memories \
  -H 'content-type: application/json' \
  -d '{"type":"project","name":"Pricing rule","description":"Markup defaults","tags":["pricing"],"body":"Default multiplier is 2.5."}'

curl -s 'localhost:4100/api/memory/memories?q=pricing'
curl -s -X POST localhost:4100/api/memory/admin/reindex \
  -H "authorization: Bearer $MEMORY_ADMIN_TOKEN"
find memory -name '*.md' -print     # file-first proof
rm memory.db* && cargo run          # self-heal proof
```

## Hardening notes

- `Json<CreateMemory>` rejections (malformed body) return Axum's default 422 body, not the
  `{ success, error }` envelope. To enforce the envelope, accept
  `Result<Json<CreateMemory>, JsonRejection>` and map the rejection to `ApiError::BadRequest`.
- `RequestBodyLimitLayer` returns 413 with its own body for oversized payloads; document the
  limit for clients or add an error-formatting middleware.
- `MEMORY_ADMIN_TOKEN` unset means reindex is unauthenticated. Require it outside local dev.
- When embedding this service in an existing Axum app, mount `router(state)` with
  `.nest("/api/memory", ...)` or merge routers, and reuse the app's JWT middleware for admin
  routes instead of the static token.
