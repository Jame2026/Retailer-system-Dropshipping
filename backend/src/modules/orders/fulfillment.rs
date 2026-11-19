//! Port of `server/services/fulfillment.service.ts`.
//!
//! Tracking sync only accepts `trackingNumber` from the supplier response.
//! Zendrop's sandbox/API payload uses `tracking_number`, so those orders are
//! intentionally left untouched — same as the Node implementation.

use serde_json::Value;
use sqlx::PgPool;

use crate::error::ApiError;
use crate::integrations::suppliers::cj::CjOrderService;
use crate::modules::AppState;
use crate::types::SupplierType;

use super::service::OrderRow;

/// Syncs pending tracking numbers for dispatched / supplier-processing orders.
/// Returns the number of orders that were marked `SHIPPED`.
pub async fn sync_pending_fulfillments(state: &AppState) -> Result<u64, ApiError> {
    let pool = state.db()?;

    tracing::info!("Running supplier tracking sync cycle...");

    let orders: Vec<OrderRow> = sqlx::query_as(
        r#"SELECT * FROM "Order"
           WHERE status IN ('DISPATCHED_TO_SUPPLIER', 'SUPPLIER_PROCESSING')
             AND "supplierOrderId" IS NOT NULL"#,
    )
    .fetch_all(pool)
    .await?;

    let mut synced = 0u64;

    for order in orders {
        let Some(supplier_order_id) = order
            .supplier_order_id
            .clone()
            .filter(|value| !value.is_empty())
        else {
            continue;
        };

        match sync_one(state, pool, &order, &supplier_order_id).await {
            Ok(true) => synced += 1,
            Ok(false) => {}
            Err(err) => {
                tracing::error!(order_id = %order.id, error = %err, "Error syncing tracking for order")
            }
        }
    }

    Ok(synced)
}

async fn sync_one(
    state: &AppState,
    pool: &PgPool,
    order: &OrderRow,
    supplier_order_id: &str,
) -> Result<bool, ApiError> {
    let tracking_info: Option<Value> = match order.supplier_type {
        Some(SupplierType::Cj) => {
            CjOrderService::new(&state.cj)
                .get_tracking_info(supplier_order_id)
                .await
        }
        Some(SupplierType::Zendrop) => {
            Some(state.zendrop.get_tracking_info(supplier_order_id).await)
        }
        _ => None,
    };

    let Some(info) = tracking_info else {
        return Ok(false);
    };

    let Some(tracking_number) = info
        .get("trackingNumber")
        .and_then(Value::as_str)
        .filter(|value| !value.is_empty())
    else {
        return Ok(false);
    };

    let logistic_name = info
        .get("logisticName")
        .and_then(Value::as_str)
        .filter(|value| !value.is_empty())
        .unwrap_or("USPS");

    let existing: Option<String> =
        sqlx::query_scalar(r#"SELECT id FROM "Fulfillment" WHERE "orderId" = $1 LIMIT 1"#)
            .bind(&order.id)
            .fetch_optional(pool)
            .await?;

    if let Some(fulfillment_id) = existing {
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
        let supplier_type = order.supplier_type.unwrap_or(SupplierType::Cj);
        let tracking_url =
            format!("https://tools.usps.com/go/TrackConfirmAction?tLabels={tracking_number}");

        sqlx::query(
            r#"INSERT INTO "Fulfillment"
               (id, "orderId", "supplierType", "trackingNumber", "trackingCompany",
                "trackingUrl", status, "syncedToShopify", "createdAt", "updatedAt")
               VALUES (gen_random_uuid()::text, $1, $2::"SupplierType", $3, $4, $5,
                       'IN_TRANSIT'::"FulfillmentStatus", false, NOW(), NOW())"#,
        )
        .bind(&order.id)
        .bind(supplier_type.as_str())
        .bind(tracking_number)
        .bind(logistic_name)
        .bind(&tracking_url)
        .execute(pool)
        .await?;
    }

    sqlx::query(r#"UPDATE "Order" SET status = 'SHIPPED', "updatedAt" = NOW() WHERE id = $1"#)
        .bind(&order.id)
        .execute(pool)
        .await?;

    tracing::info!(
        order_id = %order.id,
        tracking_number = %tracking_number,
        "Synced supplier tracking number and marked order as SHIPPED"
    );

    Ok(true)
}
