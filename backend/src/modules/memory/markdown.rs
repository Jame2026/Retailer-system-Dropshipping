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
pub const MAX_TAG_LEN: usize = 40;
pub const MAX_SLUG: usize = 64;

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
    /// SHA-256 of the canonical rendering (frontmatter + body), used to skip
    /// unchanged files during reindex.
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
        Ok(Self {
            frontmatter,
            body,
            hash,
        })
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
    if name.is_empty() || name.chars().count() > MAX_NAME {
        return Err(ApiError::bad(format!("name must be 1..={MAX_NAME} chars")));
    }

    let description = frontmatter.description.trim();
    if description.is_empty() || description.chars().count() > MAX_DESCRIPTION {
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
        .any(|tag| tag.trim().is_empty() || tag.chars().count() > MAX_TAG_LEN)
    {
        return Err(ApiError::bad(format!(
            "tags must be 1..={MAX_TAG_LEN} chars and non-empty"
        )));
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
        .trim_start_matches(|ch| ch == '\r' || ch == '\n')
        .to_string();

    Ok((frontmatter, body))
}

fn split_closing(rest: &str) -> Result<(&str, &str), ApiError> {
    let mut offset = 0usize;
    for line in rest.split_inclusive('\n') {
        let bare = line.trim_end_matches(|ch| ch == '\r' || ch == '\n');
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

    for ch in name.chars().flat_map(|ch| ch.to_lowercase()) {
        if ch.is_ascii_alphanumeric() {
            out.push(ch);
            last_dash = false;
        } else if !last_dash && !out.is_empty() {
            out.push('-');
            last_dash = true;
        }
    }

    let mut slug: String = out.trim_matches('-').chars().take(MAX_SLUG).collect();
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

/// Rejects absolute paths, `..`, drive prefixes and non-`.md` files, then
/// asserts the result stays inside `root`.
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

/// Write to a sibling temp file, fsync, then rename over the target so a crash
/// can never leave a half-written memory.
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slugify_basic() {
        assert_eq!(slugify("Hello, World!"), "hello-world");
        assert_eq!(slugify("   "), "memory");
        assert_eq!(slugify(&"a".repeat(100)).len(), MAX_SLUG);
    }

    #[test]
    fn frontmatter_round_trip() {
        let record = MemoryRecord::new(
            "project".to_string(),
            "Pricing rule".to_string(),
            "How markup is resolved".to_string(),
            vec!["orders".to_string()],
            "Body **text**".to_string(),
            None,
        )
        .expect("record should be valid");

        let rendered = render(&record.frontmatter, &record.body).expect("render");
        let (frontmatter, body) = parse(&rendered).expect("parse");

        assert_eq!(frontmatter.id, record.frontmatter.id);
        assert_eq!(frontmatter.kind, "project");
        assert_eq!(body.trim(), "Body **text**");
    }

    #[test]
    fn parses_crlf_files() {
        let raw = "---\r\nid: 018f4c2e-6a1b-7c3d-9e0f-1a2b3c4d5e6f\r\nname: A\r\ndescription: D\r\ntype: user\r\ncreated_at: 2026-11-18T00:00:00Z\r\nupdated_at: 2026-11-18T00:00:00Z\r\n---\r\n\r\nhello\r\n";
        let (frontmatter, body) = parse(raw).expect("parse CRLF");
        assert_eq!(frontmatter.name, "A");
        assert_eq!(body.trim(), "hello");
    }

    #[test]
    fn rejects_path_traversal() {
        let root = Path::new("srv/memory");
        assert!(safe_join(root, "../secret.md").is_err());
        assert!(safe_join(root, "/etc/passwd.md").is_err());
        assert!(safe_join(root, "user/ok.txt").is_err());
        assert!(safe_join(root, "user/ok.md").is_ok());
    }

    #[test]
    fn rejects_unknown_type() {
        assert!(MemoryRecord::new(
            "secrets".to_string(),
            "x".to_string(),
            "y".to_string(),
            vec![],
            "z".to_string(),
            None,
        )
        .is_err());
    }
}
