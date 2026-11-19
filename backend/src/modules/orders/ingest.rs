//! Port of `server/services/order.ingest.ts`.
//!
//! Ingestion is idempotent on `admin_graphql_api_id || id`: a repeat POST
//! returns the existing order untouched. Address validation decides between
//! `PENDING_HOLD` and `MANUAL_REVIEW`, and the hold window comes from the
//! `orders.holdDurationMinutes` app setting (JSON encoded), falling back to
//! `HOLD_BUFFER_HOURS * 60`.

use chrono::{DateTime, Duration, Utc};
use serde_json::Value;
use sqlx::PgPool;

use crate::config::constants;
use crate::error::ApiError;
use crate::modules::AppState;
use crate::types::{OrderStatus, StoreOrderPayload};
use crate::utils::address_normalizer::{normalize_address, RawAddress};

use super::helpers::{js_number, js_string, js_truthy};
use super::service::{OrderItemRow, OrderRow};

/// `String(payload.admin_graphql_api_id || payload.id)`.
fn external_order_id(payload: &StoreOrderPayload) -> String {
    match payload
        .admin_graphql_api_id
        .as_deref()
        .filter(|value| !value.is_empty())
    {
        Some(value) => value.to_string(),
        None => js_string(&payload.id),
    }
}

fn order_created_at(raw: &str) -> DateTime<Utc> {
    match DateTime::parse_from_rfc3339(raw) {
        Ok(value) => value.with_timezone(&Utc),
        Err(_) => {
            tracing::warn!(created_at = raw, "Unparsable order created_at; using now()");
            Utc::now()
        }
    }
}

fn numeric_setting(raw: &str) -> Option<f64> {
    let parsed: Value = serde_json::from_str(raw).ok()?;
    let number = match parsed {
        Value::Number(number) => number.as_f64(),
        Value::String(text) => text.trim().parse::<f64>().ok(),
        Value::Bool(flag) => Some(if flag { 1.0 } else { 0.0 }),
        _ => None,
    }?;

    if number.is_finite() && number != 0.0 {
        Some(number)
    } else {
        None
    }
}

/// `orders.holdDurationMinutes` (minutes), default `HOLD_BUFFER_HOURS * 60`.
/// A malformed row falls back silently, exactly like the Node `try {} catch {}`.
async fn hold_minutes(pool: &PgPool) -> f64 {
    let default = constants::HOLD_BUFFER_HOURS * 60.0;

    let raw: Option<String> = match sqlx::query_scalar(
        r#"SELECT value FROM "AppSetting" WHERE key = 'orders.holdDurationMinutes'"#,
    )
    .fetch_optional(pool)
    .await
    {
        Ok(value) => value,
        Err(err) => {
            tracing::warn!(error = %err, "Failed to read orders.holdDurationMinutes");
            return default;
        }
    };

    raw.filter(|value| !value.is_empty())
        .and_then(|value| numeric_setting(&value))
        .unwrap_or(default)
}

fn address_fallback(payload: &StoreOrderPayload) -> RawAddress {
    RawAddress {
        name: Some(if payload.name.is_empty() {
            "Valued Customer".to_string()
        } else {
            payload.name.clone()
        }),
        address1: Some("123 Main St".to_string()),
        city: Some("Austin".to_string()),
        province: Some("Texas".to_string()),
        province_code: Some("TX".to_string()),
        zip: Some("78701".to_string()),
        country: Some("United States".to_string()),
        country_code: Some("US".to_string()),
        ..Default::default()
    }
}

fn raw_address(payload: &StoreOrderPayload) -> RawAddress {
    match &payload.shipping_address {
        Some(address) => RawAddress {
            name: Some(address.name.clone()),
            address1: Some(address.address1.clone()),
            address2: address.address2.clone(),
            city: Some(address.city.clone()),
            province: Some(address.province.clone()),
            province_code: address.province_code.clone(),
            zip: Some(address.zip.clone()),
            country: Some(address.country.clone()),
            country_code: Some(address.country_code.clone()),
            phone: address.phone.clone(),
        },
        None => address_fallback(payload),
    }
}

pub(super) async fn order_with_items(pool: &PgPool, order: OrderRow) -> Result<Value, ApiError> {
    let items: Vec<OrderItemRow> =
        sqlx::query_as(r#"SELECT * FROM "OrderItem" WHERE "orderId" = $1"#)
            .bind(&order.id)
            .fetch_all(pool)
            .await?;

    let mut value = serde_json::to_value(&order)?;
    if let Some(object) = value.as_object_mut() {
        object.insert("items".into(), serde_json::to_value(&items)?);
    }
    Ok(value)
}

/// Creates the order (or returns the existing one) in the dropshipping pipeline.
pub async fn ingest_store_order(
    state: &AppState,
    payload: &StoreOrderPayload,
) -> Result<Value, ApiError> {
    let pool = state.db()?;
    let external_order_id = external_order_id(payload);

    let existing: Option<OrderRow> =
        sqlx::query_as(r#"SELECT * FROM "Order" WHERE "shopifyOrderId" = $1"#)
            .bind(&external_order_id)
            .fetch_optional(pool)
            .await?;

    if let Some(existing) = existing {
        tracing::info!(
            external_order_id = %external_order_id,
            "Order already exists in database, skipping duplicate ingestion"
        );
        return order_with_items(pool, existing).await;
    }

    let normalized = normalize_address(&raw_address(payload));
    let hold_expires_at =
        Utc::now() + Duration::milliseconds((hold_minutes(pool).await * 60_000.0) as i64);

    let status = if normalized.is_valid {
        OrderStatus::PendingHold
    } else {
        OrderStatus::ManualReview
    };

    let notes = if normalized.is_valid {
        None
    } else {
        Some(format!(
            "Address validation failed: {}",
            normalized.validation_errors.join("; ")
        ))
    };

    let order_number = if payload.name.is_empty() {
        js_string(&payload.order_number)
    } else {
        payload.name.clone()
    };

    let customer_email = if payload.email.is_empty() {
        "no-email@customer.com".to_string()
    } else {
        payload.email.clone()
    };

    let customer_phone = payload
        .phone
        .clone()
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| normalized.phone.clone());

    let currency = if payload.currency.is_empty() {
        "USD".to_string()
    } else {
        payload.currency.clone()
    };

    let financial_status = if payload.financial_status.is_empty() {
        "paid".to_string()
    } else {
        payload.financial_status.clone()
    };

    let mut transaction = pool.begin().await?;

    let order_id: String = sqlx::query_scalar(
        r#"
        INSERT INTO "Order" (
          id, "shopifyOrderId", "shopifyOrderNumber", "shopifyCreatedAt",
          "customerEmail", "customerPhone",
          "shippingName", "shippingAddress1", "shippingAddress2", "shippingCity",
          "shippingProvince", "shippingProvinceCode", "shippingZip",
          "shippingCountry", "shippingCountryCode",
          currency, "totalPrice", "subtotalPrice", "financialStatus",
          status, "holdExpiresAt", "manualReviewNotes", "createdAt", "updatedAt"
        ) VALUES (
          gen_random_uuid()::text, $1, $2, $3, $4, $5,
          $6, $7, $8, $9, $10, $11, $12, $13, $14,
          $15, $16, $17, $18, $19::"OrderStatus", $20, $21, NOW(), NOW()
        )
        RETURNING id
        "#,
    )
    .bind(&external_order_id)
    .bind(&order_number)
    .bind(order_created_at(&payload.created_at))
    .bind(&customer_email)
    .bind(&customer_phone)
    .bind(&normalized.name)
    .bind(&normalized.address1)
    .bind(&normalized.address2)
    .bind(&normalized.city)
    .bind(&normalized.state_name)
    .bind(&normalized.state_code)
    .bind(&normalized.zip_code)
    .bind(&normalized.country)
    .bind(&normalized.country_code)
    .bind(&currency)
    .bind(js_number(&payload.total_price))
    .bind(js_number(&payload.subtotal_price))
    .bind(&financial_status)
    .bind(status.as_str())
    .bind(hold_expires_at)
    .bind(&notes)
    .fetch_one(&mut *transaction)
    .await?;

    for item in &payload.line_items {
        let sku_mapping_id: Option<String> =
            sqlx::query_scalar(r#"SELECT id FROM "SkuMapping" WHERE "storeSku" = $1"#)
                .bind(&item.sku)
                .fetch_optional(&mut *transaction)
                .await?;

        let external_product_id = item
            .product_id
            .as_ref()
            .filter(|value| js_truthy(value))
            .map(js_string);

        let variant_title = item.variant_title.clone().filter(|value| !value.is_empty());

        sqlx::query(
            r#"
            INSERT INTO "OrderItem" (
              id, "orderId", "shopifyLineItemId", "shopifyProductId",
              "shopifyVariantId", title, "variantTitle", "storeSku",
              quantity, price, "skuMappingId", "createdAt", "updatedAt"
            ) VALUES (
              gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW()
            )
            "#,
        )
        .bind(&order_id)
        .bind(js_string(&item.id))
        .bind(&external_product_id)
        .bind(js_string(&item.variant_id))
        .bind(&item.title)
        .bind(&variant_title)
        .bind(&item.sku)
        .bind(item.quantity)
        .bind(js_number(&item.price))
        .bind(&sku_mapping_id)
        .execute(&mut *transaction)
        .await?;
    }

    transaction.commit().await?;

    let order: OrderRow = sqlx::query_as(r#"SELECT * FROM "Order" WHERE id = $1"#)
        .bind(&order_id)
        .fetch_one(pool)
        .await?;

    tracing::info!(
        order_id = %order.id,
        order_number = %order.order_number,
        status = order.status.as_str(),
        "Ingested new store order into dropshipping pipeline"
    );

    order_with_items(pool, order).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn payload() -> StoreOrderPayload {
        StoreOrderPayload {
            id: json!(1),
            admin_graphql_api_id: Some("gid://shopify/Order/1".into()),
            name: "#1001".into(),
            order_number: json!(1001),
            created_at: "2026-11-18T00:00:00.000Z".into(),
            cancelled_at: None,
            cancel_reason: None,
            email: "buyer@example.com".into(),
            phone: None,
            currency: "USD".into(),
            total_price: json!("19.98"),
            subtotal_price: json!("19.98"),
            total_shipping_price_set: None,
            total_tax: None,
            financial_status: "paid".into(),
            shipping_address: None,
            line_items: vec![],
        }
    }

    #[test]
    fn external_id_prefers_graphql_id_and_falls_back_to_numeric_id() {
        let mut input = payload();
        assert_eq!(external_order_id(&input), "gid://shopify/Order/1");

        input.admin_graphql_api_id = None;
        assert_eq!(external_order_id(&input), "1");

        input.admin_graphql_api_id = Some(String::new());
        assert_eq!(external_order_id(&input), "1");
    }

    #[test]
    fn numeric_settings_match_javascript_number_coercion() {
        assert_eq!(numeric_setting("30"), Some(30.0));
        assert_eq!(numeric_setting("\"45\""), Some(45.0));
        assert_eq!(numeric_setting("0"), None);
        assert_eq!(numeric_setting("null"), None);
        assert_eq!(numeric_setting("false"), None);
        assert_eq!(numeric_setting("not json"), None);
    }

    #[test]
    fn fallback_address_matches_node_defaults() {
        let mut input = payload();
        input.name = String::new();
        let raw = raw_address(&input);
        assert_eq!(raw.name.as_deref(), Some("Valued Customer"));
        assert_eq!(raw.address1.as_deref(), Some("123 Main St"));
        assert_eq!(raw.province_code.as_deref(), Some("TX"));
    }
}
