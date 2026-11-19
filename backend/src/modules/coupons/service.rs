//! Port of `server/services/coupon.service.ts`.
//!
//! The real `Coupon` model only has `id`, `title`, `createdAt`, `updatedAt`
//! (`server/prisma/schema.prisma`). The Node service forwards `req.body`
//! straight to Prisma, so unknown arguments surface as Prisma errors -> 500.
//! This port accepts the business column `title` (`null` allowed), manages the
//! technical columns server-side (`gen_random_uuid()::text`, `NOW()`) and maps
//! every other key to a 500 "Unknown argument" envelope.

use chrono::{DateTime, SecondsFormat, Utc};
use serde::Serialize;
use serde_json::{Map, Value};
use sqlx::{FromRow, PgPool};

use crate::error::ApiError;

/// Columns accepted in a create payload. Technical columns are server-managed.
const CREATE_FIELDS: &[&str] = &["title"];
/// Columns accepted in an update payload.
const UPDATE_FIELDS: &[&str] = &["title"];

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct CouponRow {
    pub id: String,
    pub title: Option<String>,
    #[sqlx(rename = "createdAt")]
    #[serde(rename = "createdAt", serialize_with = "serialize_dt")]
    pub created_at: DateTime<Utc>,
    #[sqlx(rename = "updatedAt")]
    #[serde(rename = "updatedAt", serialize_with = "serialize_dt")]
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize)]
pub struct CouponPage {
    pub items: Vec<CouponRow>,
    pub total: i64,
    pub page: i64,
    pub limit: i64,
    #[serde(rename = "totalPages")]
    pub total_pages: i64,
}

/// Prisma serialises `DateTime` as ISO-8601 with millisecond precision.
fn serialize_dt<S>(value: &DateTime<Utc>, serializer: S) -> Result<S::Ok, S::Error>
where
    S: serde::Serializer,
{
    serializer.serialize_str(&value.to_rfc3339_opts(SecondsFormat::Millis, true))
}

pub const COUPON_COLUMNS: &str = r#"id, title, "createdAt", "updatedAt""#;

pub async fn get_all(pool: &PgPool, page: i64, limit: i64) -> Result<CouponPage, ApiError> {
    let skip = (page - 1) * limit;

    let items = sqlx::query_as::<_, CouponRow>(&format!(
        r#"SELECT {COUPON_COLUMNS} FROM "Coupon" ORDER BY "createdAt" DESC OFFSET $1 LIMIT $2"#
    ))
    .bind(skip)
    .bind(limit)
    .fetch_all(pool)
    .await?;

    let total: i64 = sqlx::query_scalar(r#"SELECT COUNT(*) FROM "Coupon""#)
        .fetch_one(pool)
        .await?;

    Ok(CouponPage {
        items,
        total,
        page,
        limit,
        total_pages: (total as f64 / limit as f64).ceil() as i64,
    })
}

pub async fn get_by_id(pool: &PgPool, id: &str) -> Result<Option<CouponRow>, ApiError> {
    let row = sqlx::query_as::<_, CouponRow>(&format!(
        r#"SELECT {COUPON_COLUMNS} FROM "Coupon" WHERE id = $1 LIMIT 1"#
    ))
    .bind(id)
    .fetch_optional(pool)
    .await?;

    Ok(row)
}

pub async fn create(pool: &PgPool, body: &Value) -> Result<CouponRow, ApiError> {
    let object = require_object(body)?;
    reject_unknown(object, CREATE_FIELDS)?;

    let title = optional_string(object.get("title"), "title")?;

    let row = sqlx::query_as::<_, CouponRow>(&format!(
        r#"INSERT INTO "Coupon" (id, title, "createdAt", "updatedAt")
           VALUES (gen_random_uuid()::text, $1, NOW(), NOW())
           RETURNING {COUPON_COLUMNS}"#
    ))
    .bind(title)
    .fetch_one(pool)
    .await?;

    Ok(row)
}

pub async fn update(pool: &PgPool, id: &str, body: &Value) -> Result<CouponRow, ApiError> {
    let object = require_object(body)?;
    reject_unknown(object, UPDATE_FIELDS)?;

    // Prisma `update({ data: {} })` is a no-op that still returns the row.
    if !object.contains_key("title") {
        return get_by_id(pool, id).await?.ok_or_else(missing_update);
    }

    let title = optional_string(object.get("title"), "title")?;

    let row = sqlx::query_as::<_, CouponRow>(&format!(
        r#"UPDATE "Coupon" SET title = $2, "updatedAt" = NOW()
           WHERE id = $1
           RETURNING {COUPON_COLUMNS}"#
    ))
    .bind(id)
    .bind(title)
    .fetch_optional(pool)
    .await?
    .ok_or_else(missing_update)?;

    Ok(row)
}

pub async fn delete(pool: &PgPool, id: &str) -> Result<(), ApiError> {
    let result = sqlx::query(r#"DELETE FROM "Coupon" WHERE id = $1"#)
        .bind(id)
        .execute(pool)
        .await?;

    if result.rows_affected() == 0 {
        return Err(missing_delete());
    }

    Ok(())
}

fn require_object(body: &Value) -> Result<&Map<String, Value>, ApiError> {
    body.as_object()
        .ok_or_else(|| ApiError::internal("Argument `data` must be an object."))
}

fn reject_unknown(object: &Map<String, Value>, known: &[&str]) -> Result<(), ApiError> {
    for key in object.keys() {
        if !known.contains(&key.as_str()) {
            return Err(ApiError::internal(format!(
                "Unknown argument `{key}`. Available options are marked with ?."
            )));
        }
    }
    Ok(())
}

/// `null`/absent => `None`; strings pass through; anything else is the Prisma
/// "Invalid value provided" type error (500).
fn optional_string(value: Option<&Value>, field: &str) -> Result<Option<String>, ApiError> {
    match value {
        None | Some(Value::Null) => Ok(None),
        Some(Value::String(text)) => Ok(Some(text.clone())),
        Some(other) => Err(ApiError::internal(format!(
            "Argument `{field}`: Invalid value provided. Expected String, provided {}.",
            json_type_name(other)
        ))),
    }
}

pub fn json_type_name(value: &Value) -> &'static str {
    match value {
        Value::Null => "Null",
        Value::Bool(_) => "Boolean",
        Value::Number(number) if number.is_i64() || number.is_u64() => "Int",
        Value::Number(_) => "Float",
        Value::String(_) => "String",
        Value::Array(_) => "Array",
        Value::Object(_) => "Object",
    }
}

/// Prisma P2025 for `update`.
pub fn missing_update() -> ApiError {
    ApiError::internal(
        "An operation failed because it depends on one or more records that were \
         required but not found. Record to update not found.",
    )
}

/// Prisma P2025 for `delete`.
pub fn missing_delete() -> ApiError {
    ApiError::internal(
        "An operation failed because it depends on one or more records that were \
         required but not found. Record to delete not found.",
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unknown_arguments_are_internal_errors() {
        let object = serde_json::json!({ "title": "X", "discount": 10 });
        let error = reject_unknown(object.as_object().unwrap(), CREATE_FIELDS).unwrap_err();
        assert!(
            matches!(error, ApiError::Internal(message) if message.contains("Unknown argument `discount`"))
        );
    }

    #[test]
    fn title_accepts_null_and_strings_only() {
        assert_eq!(optional_string(None, "title").unwrap(), None);
        assert_eq!(optional_string(Some(&Value::Null), "title").unwrap(), None);
        assert_eq!(
            optional_string(Some(&Value::String("Hi".into())), "title").unwrap(),
            Some("Hi".to_string())
        );
        assert!(optional_string(Some(&Value::Number(1.into())), "title").is_err());
    }
}
