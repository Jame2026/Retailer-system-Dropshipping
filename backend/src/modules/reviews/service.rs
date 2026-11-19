//! Port of `server/services/review.service.ts`.
//!
//! The real `Review` model only has `id`, `rating`, `comment`, `createdAt`
//! (`server/prisma/schema.prisma`). The Node service forwards `req.body`
//! straight to Prisma, so unknown arguments surface as Prisma errors -> 500.
//! This port accepts `rating`/`comment`, manages `id`/`createdAt` server-side
//! and maps every other key to a 500 "Unknown argument" envelope.

use chrono::{DateTime, SecondsFormat, Utc};
use serde::Serialize;
use serde_json::{Map, Value};
use sqlx::{FromRow, PgPool};

use crate::error::ApiError;

/// Columns accepted in a create/update payload. Technical columns are
/// server-managed (`gen_random_uuid()::text`, `NOW()`).
const WRITABLE_FIELDS: &[&str] = &["rating", "comment"];

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct ReviewRow {
    pub id: String,
    pub rating: i32,
    pub comment: String,
    #[sqlx(rename = "createdAt")]
    #[serde(rename = "createdAt", serialize_with = "serialize_dt")]
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ReviewPage {
    pub items: Vec<ReviewRow>,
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

pub const REVIEW_COLUMNS: &str = r#"id, rating, comment, "createdAt""#;

pub async fn get_all(pool: &PgPool, page: i64, limit: i64) -> Result<ReviewPage, ApiError> {
    let skip = (page - 1) * limit;

    let items = sqlx::query_as::<_, ReviewRow>(&format!(
        r#"SELECT {REVIEW_COLUMNS} FROM "Review" ORDER BY "createdAt" DESC OFFSET $1 LIMIT $2"#
    ))
    .bind(skip)
    .bind(limit)
    .fetch_all(pool)
    .await?;

    let total: i64 = sqlx::query_scalar(r#"SELECT COUNT(*) FROM "Review""#)
        .fetch_one(pool)
        .await?;

    Ok(ReviewPage {
        items,
        total,
        page,
        limit,
        total_pages: (total as f64 / limit as f64).ceil() as i64,
    })
}

pub async fn get_by_id(pool: &PgPool, id: &str) -> Result<Option<ReviewRow>, ApiError> {
    let row = sqlx::query_as::<_, ReviewRow>(&format!(
        r#"SELECT {REVIEW_COLUMNS} FROM "Review" WHERE id = $1 LIMIT 1"#
    ))
    .bind(id)
    .fetch_optional(pool)
    .await?;

    Ok(row)
}

pub async fn create(pool: &PgPool, body: &Value) -> Result<ReviewRow, ApiError> {
    let object = require_object(body)?;
    reject_unknown(object)?;

    let rating_value = object
        .get("rating")
        .ok_or_else(|| ApiError::internal("Argument `rating` is missing."))?;
    let rating = parse_rating(rating_value)?;

    let comment_value = object
        .get("comment")
        .ok_or_else(|| ApiError::internal("Argument `comment` is missing."))?;
    let comment = required_string(comment_value, "comment")?;

    let row = sqlx::query_as::<_, ReviewRow>(&format!(
        r#"INSERT INTO "Review" (id, rating, comment, "createdAt")
           VALUES (gen_random_uuid()::text, $1, $2, NOW())
           RETURNING {REVIEW_COLUMNS}"#
    ))
    .bind(rating)
    .bind(comment)
    .fetch_one(pool)
    .await?;

    Ok(row)
}

pub async fn update(pool: &PgPool, id: &str, body: &Value) -> Result<ReviewRow, ApiError> {
    let object = require_object(body)?;
    reject_unknown(object)?;

    // Prisma `update({ data: {} })` is a no-op that still returns the row.
    if !object.contains_key("rating") && !object.contains_key("comment") {
        return get_by_id(pool, id).await?.ok_or_else(missing_update);
    }

    let rating = match object.get("rating") {
        Some(value) => Some(parse_rating(value)?),
        None => None,
    };
    let comment = match object.get("comment") {
        Some(value) => Some(required_string(value, "comment")?),
        None => None,
    };

    // The `Review` table has no `updatedAt` column (unlike `Coupon`).
    let row = sqlx::query_as::<_, ReviewRow>(&format!(
        r#"UPDATE "Review" SET
               rating = CASE WHEN $2 THEN $3 ELSE rating END,
               comment = CASE WHEN $4 THEN $5 ELSE comment END
           WHERE id = $1
           RETURNING {REVIEW_COLUMNS}"#
    ))
    .bind(id)
    .bind(rating.is_some())
    .bind(rating)
    .bind(comment.is_some())
    .bind(comment)
    .fetch_optional(pool)
    .await?
    .ok_or_else(missing_update)?;

    Ok(row)
}

pub async fn delete(pool: &PgPool, id: &str) -> Result<(), ApiError> {
    let result = sqlx::query(r#"DELETE FROM "Review" WHERE id = $1"#)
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

fn reject_unknown(object: &Map<String, Value>) -> Result<(), ApiError> {
    for key in object.keys() {
        if !WRITABLE_FIELDS.contains(&key.as_str()) {
            return Err(ApiError::internal(format!(
                "Unknown argument `{key}`. Available options are marked with ?."
            )));
        }
    }
    Ok(())
}

/// Prisma `Int` accepts integer-valued JSON numbers only.
fn parse_rating(value: &Value) -> Result<i32, ApiError> {
    let number = match value {
        Value::Number(number) => number.as_f64(),
        _ => None,
    };

    let Some(number) = number else {
        return Err(ApiError::internal(format!(
            "Argument `rating`: Invalid value provided. Expected Int, provided {}.",
            json_type_name(value)
        )));
    };

    if !number.is_finite()
        || number.fract() != 0.0
        || number < i32::MIN as f64
        || number > i32::MAX as f64
    {
        return Err(ApiError::internal(
            "Argument `rating`: Invalid value provided. Expected Int, provided Float.",
        ));
    }

    Ok(number as i32)
}

fn required_string(value: &Value, field: &str) -> Result<String, ApiError> {
    match value {
        Value::String(text) => Ok(text.clone()),
        other => Err(ApiError::internal(format!(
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
    fn rating_accepts_integer_numbers_only() {
        assert_eq!(parse_rating(&Value::from(5)).unwrap(), 5);
        assert_eq!(parse_rating(&Value::from(4.0)).unwrap(), 4);
        assert!(parse_rating(&Value::from(4.5)).is_err());
        assert!(parse_rating(&Value::from("5")).is_err());
        assert!(parse_rating(&Value::Null).is_err());
    }

    #[test]
    fn unknown_arguments_are_internal_errors() {
        let object = serde_json::json!({ "rating": 5, "author": "x" });
        let error = reject_unknown(object.as_object().unwrap()).unwrap_err();
        assert!(
            matches!(error, ApiError::Internal(message) if message.contains("Unknown argument `author`"))
        );
    }

    #[test]
    fn comment_requires_a_string() {
        assert_eq!(
            required_string(&Value::String("Great".into()), "comment").unwrap(),
            "Great"
        );
        assert!(required_string(&Value::Null, "comment").is_err());
    }
}
