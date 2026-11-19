use std::path::Path as FsPath;

use axum::extract::rejection::QueryRejection;
use axum::extract::{Path as UrlPath, Query, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::IntoResponse;
use axum::routing::{get, post};
use axum::{Json, Router};
use serde::Deserialize;
use serde_json::{json, Value};
use uuid::Uuid;

use crate::error::ApiError;
use crate::json::ApiJson;
use crate::middleware::auth::require_bearer;

use super::indexer;
use super::markdown::{self, MemoryRecord};
use super::MemoryState;

pub fn router(state: MemoryState) -> Router {
    Router::new()
        // The application-level `/health` belongs to the Node-compatible API
        // router; keep the memory health check under its own prefix to avoid a
        // duplicate route panic when the routers are merged.
        .route("/api/memory/health", get(health))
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

async fn health(State(state): State<MemoryState>) -> Result<Json<Value>, ApiError> {
    let indexed = indexer::count(&state.pool).await?;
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
    State(state): State<MemoryState>,
    query: Result<Query<ListQuery>, QueryRejection>,
) -> Result<Json<Value>, ApiError> {
    let Query(query) = query.map_err(|rejection| ApiError::bad(rejection.body_text()))?;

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
    State(state): State<MemoryState>,
    UrlPath(id): UrlPath<String>,
) -> Result<Json<Value>, ApiError> {
    validate_id(&id)?;

    let relative = indexer::path_for_id(&state.pool, &id).await?;
    let path = markdown::safe_join(&state.root, &relative)?;
    let raw = read_memory_file(&path).await?;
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
    State(state): State<MemoryState>,
    ApiJson(payload): ApiJson<CreateMemory>,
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

    let relative = allocate_path(
        &state.root,
        &record.frontmatter.kind,
        &record.frontmatter.name,
    )?;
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
    State(state): State<MemoryState>,
    UrlPath(id): UrlPath<String>,
    ApiJson(payload): ApiJson<UpdateMemory>,
) -> Result<Json<Value>, ApiError> {
    validate_id(&id)?;
    let _guard = state.write_lock.lock().await;

    let old_relative = indexer::path_for_id(&state.pool, &id).await?;
    let old_path = markdown::safe_join(&state.root, &old_relative)?;
    let raw = read_memory_file(&old_path).await?;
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
            return Err(ApiError::Conflict("target path already exists".to_string()));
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
    State(state): State<MemoryState>,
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
    State(state): State<MemoryState>,
    headers: HeaderMap,
) -> Result<Json<Value>, ApiError> {
    require_bearer(&headers, state.admin_token.as_deref())?;
    let stats = indexer::reindex(&state.pool, &state.root).await?;
    Ok(Json(json!({ "success": true, "data": stats })))
}

async fn read_memory_file(path: &FsPath) -> Result<String, ApiError> {
    tokio::fs::read_to_string(path).await.map_err(|err| {
        if err.kind() == std::io::ErrorKind::NotFound {
            ApiError::not_found("memory not found")
        } else {
            ApiError::Io(err)
        }
    })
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
        "could not allocate a unique memory path".to_string(),
    ))
}

fn normalize_tags(tags: Vec<String>) -> Result<Vec<String>, ApiError> {
    if tags.len() > markdown::MAX_TAGS {
        return Err(ApiError::bad(format!(
            "at most {} tags",
            markdown::MAX_TAGS
        )));
    }

    let mut normalized: Vec<String> = Vec::with_capacity(tags.len());
    for tag in tags {
        let tag = tag.trim().to_lowercase();
        if tag.is_empty() || tag.chars().count() > markdown::MAX_TAG_LEN {
            return Err(ApiError::bad(format!(
                "tags must be 1..={} chars",
                markdown::MAX_TAG_LEN
            )));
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_uuid_ids_only() {
        assert!(validate_id("018f4c2e-6a1b-7c3d-9e0f-1a2b3c4d5e6f").is_ok());
        assert!(validate_id("../../etc/passwd").is_err());
        assert!(validate_id("").is_err());
        assert!(validate_id(&"a".repeat(65)).is_err());
    }

    #[test]
    fn normalizes_and_dedupes_tags() {
        let tags = normalize_tags(vec![
            " Pricing ".to_string(),
            "pricing".to_string(),
            "ORDERS".to_string(),
        ])
        .expect("valid tags");
        assert_eq!(tags, vec!["pricing".to_string(), "orders".to_string()]);

        assert!(normalize_tags(vec!["".to_string()]).is_err());
    }
}
