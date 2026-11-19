//! CJ supplier webhooks. Ported from `server/routes/webhooks/supplier.routes.ts`
//! and `server/controllers/webhook.controller.ts`.
//!
//! Both `/webhooks/cj` and `/webhooks/cj/cj` are mounted. Registration pings
//! (`messageId === 'wallet-registration-check'` or an `openId` without a `type`)
//! are answered immediately and never touch the database.

use axum::body::Bytes;
use axum::extract::State;
use axum::http::HeaderMap;
use axum::routing::post;
use axum::{Json, Router};
use serde_json::{json, Value};
use sqlx::PgPool;

use crate::error::ApiError;
use crate::modules::AppState;

use super::helpers::{js_string, js_truthy};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/webhooks/cj", post(handle_cj_webhook))
        .route("/webhooks/cj/cj", post(handle_cj_webhook))
}

fn truthy_string(value: Option<&Value>) -> Option<String> {
    value
        .filter(|candidate| js_truthy(candidate))
        .map(js_string)
}

/// `params.orderId || params.storeOrderNumbers?.[0]`
fn order_id_or_number(params: &Value) -> Option<String> {
    if let Some(order_id) = truthy_string(params.get("orderId")) {
        return Some(order_id);
    }

    params
        .get("storeOrderNumbers")
        .and_then(Value::as_array)
        .and_then(|numbers| numbers.first())
        .filter(|value| js_truthy(value))
        .map(js_string)
}

fn is_registration_ping(event: &Value) -> bool {
    let message_id_matches = event
        .get("messageId")
        .and_then(Value::as_str)
        .map(|value| value == "wallet-registration-check")
        .unwrap_or(false);

    let open_id = event.get("openId").map(js_truthy).unwrap_or(false);
    let has_type = event.get("type").map(js_truthy).unwrap_or(false);

    message_id_matches || (open_id && !has_type)
}

async fn handle_cj_webhook(
    State(state): State<AppState>,
    headers: HeaderMap,
    body: Bytes,
) -> Result<Json<Value>, ApiError> {
    // express.json() yields `{}` for an empty body, so treat it the same way
    // instead of rejecting the ping with a 400.
    let event: Value = if body.is_empty() {
        json!({})
    } else {
        serde_json::from_slice(&body).map_err(|err| ApiError::bad(err.to_string()))?
    };

    let has_sign = headers.contains_key("sign");
    let event_type = event.get("type").and_then(Value::as_str).unwrap_or("");
    let message_id = event.get("messageId").and_then(Value::as_str).unwrap_or("");

    tracing::info!(
        event_type,
        message_id,
        has_sign,
        "Received CJ Dropshipping webhook push"
    );

    // Registration test message verification (must reply 200 within 3 seconds).
    if is_registration_ping(&event) {
        return Ok(Json(json!({
            "code": 200,
            "result": true,
            "message": "Webhook registration validated successfully",
        })));
    }

    let event_type = event.get("type").and_then(Value::as_str);
    let params = event.get("params").filter(|value| js_truthy(value));

    if event_type == Some("LOGISTIC") {
        if let Some(params) = params {
            let order_id_or_num = order_id_or_number(params);
            let tracking_number = truthy_string(params.get("trackingNumber"));
            let logistic_name =
                truthy_string(params.get("logisticName")).unwrap_or_else(|| "USPS".to_string());

            if let (Some(order_id_or_num), Some(tracking_number)) =
                (order_id_or_num, tracking_number)
            {
                tracing::info!(
                    order_id_or_num = %order_id_or_num,
                    tracking_number = %tracking_number,
                    logistic_name = %logistic_name,
                    "CJ LOGISTIC update received, updating order"
                );

                let pool = state.db()?;
                upsert_logistic_fulfillment(
                    pool,
                    &order_id_or_num,
                    &tracking_number,
                    &logistic_name,
                )
                .await?;
            }
        }
    } else if event_type == Some("ORDER") {
        if let Some(params) = params {
            let order_number = params
                .get("orderNumber")
                .and_then(Value::as_str)
                .unwrap_or("");
            let cj_order_id = params
                .get("cjOrderId")
                .and_then(Value::as_str)
                .unwrap_or("");
            let order_status = params
                .get("orderStatus")
                .and_then(Value::as_str)
                .unwrap_or("");
            let track_number = params
                .get("trackNumber")
                .and_then(Value::as_str)
                .unwrap_or("");

            tracing::info!(
                order_number,
                cj_order_id,
                order_status,
                track_number,
                "CJ ORDER webhook event processed"
            );
        }
    }

    Ok(Json(json!({
        "code": 200,
        "result": true,
        "message": "ok",
    })))
}

/// `prisma.fulfillment.upsert` followed by `order.update` from the controller.
async fn upsert_logistic_fulfillment(
    pool: &PgPool,
    order_id_or_num: &str,
    tracking_number: &str,
    logistic_name: &str,
) -> Result<(), ApiError> {
    let order_id: Option<String> = sqlx::query_scalar(
        r#"SELECT id FROM "Order"
           WHERE "supplierOrderId" = $1 OR "shopifyOrderNumber" = $1
           LIMIT 1"#,
    )
    .bind(order_id_or_num)
    .fetch_optional(pool)
    .await?;

    let Some(order_id) = order_id else {
        return Ok(());
    };

    let fulfillment_id: Option<String> =
        sqlx::query_scalar(r#"SELECT id FROM "Fulfillment" WHERE "orderId" = $1 LIMIT 1"#)
            .bind(&order_id)
            .fetch_optional(pool)
            .await?;

    if let Some(fulfillment_id) = fulfillment_id {
        sqlx::query(
            r#"UPDATE "Fulfillment"
               SET "trackingNumber" = $2,
                   "trackingCompany" = $3,
                   status = 'IN_TRANSIT'::"FulfillmentStatus",
                   "updatedAt" = NOW()
               WHERE id = $1"#,
        )
        .bind(&fulfillment_id)
        .bind(tracking_number)
        .bind(logistic_name)
        .execute(pool)
        .await?;
    } else {
        let tracking_url =
            format!("https://tools.usps.com/go/TrackConfirmAction?tLabels={tracking_number}");

        sqlx::query(
            r#"INSERT INTO "Fulfillment"
               (id, "orderId", "supplierType", "trackingNumber", "trackingCompany",
                "trackingUrl", status, "syncedToShopify", "createdAt", "updatedAt")
               VALUES (gen_random_uuid()::text, $1, 'CJ', $2, $3, $4,
                       'IN_TRANSIT'::"FulfillmentStatus", false, NOW(), NOW())"#,
        )
        .bind(&order_id)
        .bind(tracking_number)
        .bind(logistic_name)
        .bind(&tracking_url)
        .execute(pool)
        .await?;
    }

    sqlx::query(r#"UPDATE "Order" SET status = 'SHIPPED', "updatedAt" = NOW() WHERE id = $1"#)
        .bind(&order_id)
        .execute(pool)
        .await?;

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn registration_ping_detection_matches_node() {
        assert!(is_registration_ping(&json!({
            "messageId": "wallet-registration-check"
        })));
        assert!(is_registration_ping(&json!({
            "openId": "12345"
        })));
        assert!(is_registration_ping(&json!({
            "openId": "12345",
            "type": ""
        })));
        assert!(!is_registration_ping(&json!({
            "openId": "12345",
            "type": "LOGISTIC"
        })));
        assert!(!is_registration_ping(&json!({ "messageId": "other" })));
    }

    #[test]
    fn order_number_falls_back_to_first_store_order_number() {
        assert_eq!(
            order_id_or_number(&json!({ "orderId": "A", "storeOrderNumbers": ["B"] })),
            Some("A".to_string())
        );
        assert_eq!(
            order_id_or_number(&json!({ "orderId": "", "storeOrderNumbers": ["B", "C"] })),
            Some("B".to_string())
        );
        assert_eq!(
            order_id_or_number(&json!({ "storeOrderNumbers": [] })),
            None
        );
        assert_eq!(order_id_or_number(&json!({})), None);
    }
}
