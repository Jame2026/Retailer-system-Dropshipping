use std::collections::{HashMap, HashSet};
use std::path::Path;
use std::time::Instant;

use serde::Serialize;
use sqlx::sqlite::SqliteRow;
use sqlx::{Row, SqlitePool};
use walkdir::WalkDir;

use crate::error::ApiError;

use super::markdown::{self, MemoryRecord};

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

    // If a file's frontmatter id was edited by hand, the path may still be
    // claimed by the previous id. Drop that stale row first so UNIQUE(path)
    // cannot fail a reindex.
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
    sqlx::query_scalar::<_, String>("SELECT path FROM memory WHERE id = ? AND deleted_at IS NULL")
        .bind(id)
        .fetch_optional(pool)
        .await?
        .ok_or_else(|| ApiError::not_found("memory not found"))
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

pub async fn count(pool: &SqlitePool) -> Result<i64, ApiError> {
    let total =
        sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM memory WHERE deleted_at IS NULL")
            .fetch_one(pool)
            .await?;
    Ok(total)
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

/// FTS5 `MATCH` does its own query parsing, so raw user input must never reach
/// it. Keep alphanumerics, quote every token, join with AND.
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
        let snippet = row.try_get::<Option<String>, _>("snippet").unwrap_or(None);
        let mut summary = row_to_summary(row)?;
        summary.snippet = snippet;
        results.push(summary);
    }

    Ok(results)
}

fn row_to_summary(row: SqliteRow) -> Result<MemorySummary, ApiError> {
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

/// Rebuild the index from the Markdown tree. Idempotent: unchanged files are
/// skipped via content hash, missing files are removed from the index.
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
            if old_path.as_str() == relative.as_str() && old_hash.as_str() == record.hash.as_str() {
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn neutralizes_fts_operators() {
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

    #[test]
    fn strips_quotes_and_symbols() {
        // `NEAR(...)` is FTS5 syntax; it must degrade to a plain term.
        assert_eq!(
            sanitize_fts_query(r#"NEAR("a"*)"#),
            Some("\"NEARa\"".to_string())
        );
    }
}
