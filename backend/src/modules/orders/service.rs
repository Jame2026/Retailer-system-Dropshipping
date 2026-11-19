//! Port of `server/services/order.service.ts`.
//!
//! Kept faithful to the Node queries: 1-based `page`, `limit` default 50,
//! `PROCESSING`/`DISPATCHED_TO_SUPPLIER` expand to three statuses, and the
//! counts block reports the same keys the admin UI consumes.

use serde::Serialize;
use serde_json::{json, Value};
use sqlx::{FromRow, PgPool};

use crate::config::constants;
use crate::error::ApiError;
use crate::integrations::suppliers::cj::{CjClient, CjOrderService};
use crate::types::{FulfillmentStatus, OrderStatus, SupplierType};

#[derive(Debug, Clone, FromRow, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OrderRow {
    pub id: String,
    #[sqlx(rename = "shopifyOrderId")]
    pub external_order_id: String,
    #[sqlx(rename = "shopifyOrderNumber")]
    pub order_number: String,
    #[sqlx(rename = "shopifyCreatedAt")]
    pub order_created_at: chrono::DateTime<chrono::Utc>,
    #[sqlx(rename = "customerEmail")]
    pub customer_email: String,
    #[sqlx(rename = "customerPhone")]
    pub customer_phone: Option<String>,
    #[sqlx(rename = "shippingName")]
    pub shipping_name: String,
    #[sqlx(rename = "shippingAddress1")]
    pub shipping_address1: String,
    #[sqlx(rename = "shippingAddress2")]
    pub shipping_address2: Option<String>,
    #[sqlx(rename = "shippingCity")]
    pub shipping_city: String,
    #[sqlx(rename = "shippingProvince")]
    pub shipping_province: String,
    #[sqlx(rename = "shippingProvinceCode")]
    pub shipping_province_code: Option<String>,
    #[sqlx(rename = "shippingZip")]
    pub shipping_zip: String,
    #[sqlx(rename = "shippingCountry")]
    pub shipping_country: String,
    #[sqlx(rename = "shippingCountryCode")]
    pub shipping_country_code: String,
    pub currency: String,
    #[sqlx(rename = "totalPrice")]
    pub total_price: f64,
    #[sqlx(rename = "subtotalPrice")]
    pub subtotal_price: f64,
    #[sqlx(rename = "totalShipping")]
    pub total_shipping: f64,
    #[sqlx(rename = "totalTax")]
    pub total_tax: f64,
    #[sqlx(rename = "financialStatus")]
    pub financial_status: String,
    pub status: OrderStatus,
    #[sqlx(rename = "holdExpiresAt")]
    pub hold_expires_at: chrono::DateTime<chrono::Utc>,
    #[sqlx(rename = "releasedAt")]
    pub released_at: Option<chrono::DateTime<chrono::Utc>>,
    #[sqlx(rename = "dispatchedAt")]
    pub dispatched_at: Option<chrono::DateTime<chrono::Utc>>,
    #[sqlx(rename = "cancelledAt")]
    pub cancelled_at: Option<chrono::DateTime<chrono::Utc>>,
    #[sqlx(rename = "supplierType")]
    pub supplier_type: Option<SupplierType>,
    #[sqlx(rename = "supplierOrderId")]
    pub supplier_order_id: Option<String>,
    #[sqlx(rename = "supplierOrderNumber")]
    pub supplier_order_number: Option<String>,
    #[sqlx(rename = "supplierTotalCost")]
    pub supplier_total_cost: Option<f64>,
    #[sqlx(rename = "retryCount")]
    pub retry_count: i32,
    #[sqlx(rename = "lastErrorReason")]
    pub last_error_reason: Option<String>,
    #[sqlx(rename = "manualReviewNotes")]
    pub manual_review_notes: Option<String>,
    #[sqlx(rename = "createdAt")]
    pub created_at: chrono::DateTime<chrono::Utc>,
    #[sqlx(rename = "updatedAt")]
    pub updated_at: chrono::DateTime<chrono::Utc>,
}

#[derive(Debug, Clone, FromRow, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OrderItemRow {
    pub id: String,
    #[sqlx(rename = "orderId")]
    pub order_id: String,
    #[sqlx(rename = "shopifyLineItemId")]
    pub external_line_item_id: String,
    #[sqlx(rename = "shopifyProductId")]
    pub external_product_id: Option<String>,
    #[sqlx(rename = "shopifyVariantId")]
    pub external_variant_id: String,
    pub title: String,
    #[sqlx(rename = "variantTitle")]
    pub variant_title: Option<String>,
    #[sqlx(rename = "storeSku")]
    pub store_sku: String,
    pub quantity: i32,
    pub price: f64,
    #[sqlx(rename = "skuMappingId")]
    pub sku_mapping_id: Option<String>,
}

#[derive(Debug, Clone, FromRow, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FulfillmentRow {
    pub id: String,
    #[sqlx(rename = "orderId")]
    pub order_id: String,
    #[sqlx(rename = "supplierType")]
    pub supplier_type: SupplierType,
    #[sqlx(rename = "trackingNumber")]
    pub tracking_number: String,
    #[sqlx(rename = "trackingCompany")]
    pub tracking_company: String,
    #[sqlx(rename = "trackingUrl")]
    pub tracking_url: Option<String>,
    pub status: FulfillmentStatus,
    #[sqlx(rename = "syncedToShopify")]
    pub tracking_synced: bool,
}

fn status_filter(status: &str) -> Option<Vec<String>> {
    match status {
        "" => None,
        "PROCESSING" | "DISPATCHED_TO_SUPPLIER" => Some(vec![
            "DISPATCHED_TO_SUPPLIER".to_string(),
            "PROCESSING".to_string(),
            "SUPPLIER_PROCESSING".to_string(),
        ]),
        other => match OrderStatus::parse(other) {
            Some(parsed) => Some(vec![parsed.as_str().to_string()]),
            None => Some(vec![other.to_string()]),
        },
    }
}

pub struct OrderService;

impl OrderService {
    pub async fn get_orders(
        pool: &PgPool,
        status: Option<&str>,
        search: Option<&str>,
        page: i64,
        limit: i64,
    ) -> Result<Value, ApiError> {
        let page = page.max(1);
        let limit = if limit > 0 {
            limit
        } else {
            constants::DEFAULT_PAGE_LIMIT
        };
        let offset = (page - 1) * limit;

        let statuses = status.and_then(status_filter);
        let search_term = search
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(str::to_string);

        let orders: Vec<OrderRow> = sqlx::query_as(
            r#"
            SELECT o.* FROM "Order" o
            WHERE ($1::text[] IS NULL OR o.status::text = ANY($1::text[]))
              AND (
                $2::text IS NULL
                OR o."shopifyOrderNumber" ILIKE '%' || $2 || '%'
                OR o."customerEmail" ILIKE '%' || $2 || '%'
                OR o."shippingName" ILIKE '%' || $2 || '%'
                OR o."supplierOrderId" ILIKE '%' || $2 || '%'
                OR EXISTS (
                  SELECT 1 FROM "OrderItem" i
                  WHERE i."orderId" = o.id
                    AND (i."storeSku" ILIKE '%' || $2 || '%' OR i.title ILIKE '%' || $2 || '%')
                )
              )
            ORDER BY o."createdAt" DESC
            LIMIT $3 OFFSET $4
            "#,
        )
        .bind(statuses.as_deref())
        .bind(search_term.as_deref())
        .bind(limit)
        .bind(offset)
        .fetch_all(pool)
        .await?;

        let total: i64 = sqlx::query_scalar(
            r#"
            SELECT COUNT(*) FROM "Order" o
            WHERE ($1::text[] IS NULL OR o.status::text = ANY($1::text[]))
              AND (
                $2::text IS NULL
                OR o."shopifyOrderNumber" ILIKE '%' || $2 || '%'
                OR o."customerEmail" ILIKE '%' || $2 || '%'
                OR o."shippingName" ILIKE '%' || $2 || '%'
                OR o."supplierOrderId" ILIKE '%' || $2 || '%'
                OR EXISTS (
                  SELECT 1 FROM "OrderItem" i
                  WHERE i."orderId" = o.id
                    AND (i."storeSku" ILIKE '%' || $2 || '%' OR i.title ILIKE '%' || $2 || '%')
                )
              )
            "#,
        )
        .bind(statuses.as_deref())
        .bind(search_term.as_deref())
        .fetch_one(pool)
        .await?;

        #[derive(FromRow)]
        struct Counts {
            all_count: i64,
            pending_hold: i64,
            processing: i64,
            shipped: i64,
            failed_billing: i64,
            manual_review: i64,
            cancelled: i64,
            revenue: Option<f64>,
        }

        let counts: Counts = sqlx::query_as(
            r#"
            SELECT
              COUNT(*) AS all_count,
              COUNT(*) FILTER (WHERE status = 'PENDING_HOLD') AS pending_hold,
              COUNT(*) FILTER (WHERE status IN ('DISPATCHED_TO_SUPPLIER','PROCESSING','SUPPLIER_PROCESSING')) AS processing,
              COUNT(*) FILTER (WHERE status = 'SHIPPED') AS shipped,
              COUNT(*) FILTER (WHERE status = 'FAILED_BILLING') AS failed_billing,
              COUNT(*) FILTER (WHERE status = 'MANUAL_REVIEW') AS manual_review,
              COUNT(*) FILTER (WHERE status = 'CANCELLED') AS cancelled,
              COALESCE(SUM("totalPrice"), 0) AS revenue
            FROM "Order"
            "#,
        )
        .fetch_one(pool)
        .await?;

        let mut orders_json = Vec::with_capacity(orders.len());
        for order in &orders {
            let items: Vec<OrderItemRow> =
                sqlx::query_as(r#"SELECT * FROM "OrderItem" WHERE "orderId" = $1"#)
                    .bind(&order.id)
                    .fetch_all(pool)
                    .await?;
            let fulfillments: Vec<FulfillmentRow> =
                sqlx::query_as(r#"SELECT * FROM "Fulfillment" WHERE "orderId" = $1"#)
                    .bind(&order.id)
                    .fetch_all(pool)
                    .await?;

            let mut value = serde_json::to_value(order)?;
            if let Some(object) = value.as_object_mut() {
                object.insert("items".into(), serde_json::to_value(&items)?);
                object.insert("fulfillments".into(), serde_json::to_value(&fulfillments)?);
            }
            orders_json.push(value);
        }

        let total_pages = if limit > 0 {
            (total as f64 / limit as f64).ceil() as i64
        } else {
            1
        };

        Ok(json!({
            "orders": orders_json,
            "total": total,
            "page": page,
            "limit": limit,
            "totalPages": total_pages.max(1),
            "totalRevenue": counts.revenue.unwrap_or(0.0),
            "counts": {
                "ALL": counts.all_count,
                "PENDING_HOLD": counts.pending_hold,
                "PROCESSING": counts.processing,
                "SHIPPED": counts.shipped,
                "FAILED_BILLING": counts.failed_billing,
                "MANUAL_REVIEW": counts.manual_review,
                "CANCELLED": counts.cancelled,
            },
        }))
    }

    pub async fn find_by_id(pool: &PgPool, id: &str) -> Result<Option<OrderRow>, ApiError> {
        let order = sqlx::query_as::<_, OrderRow>(r#"SELECT * FROM "Order" WHERE id = $1"#)
            .bind(id)
            .fetch_optional(pool)
            .await?;
        Ok(order)
    }

    pub async fn get_order_detail(pool: &PgPool, id: &str) -> Result<Option<Value>, ApiError> {
        let Some(order) = Self::find_by_id(pool, id).await? else {
            return Ok(None);
        };

        let items: Vec<OrderItemRow> =
            sqlx::query_as(r#"SELECT * FROM "OrderItem" WHERE "orderId" = $1"#)
                .bind(&order.id)
                .fetch_all(pool)
                .await?;

        let fulfillments: Vec<FulfillmentRow> =
            sqlx::query_as(r#"SELECT * FROM "Fulfillment" WHERE "orderId" = $1"#)
                .bind(&order.id)
                .fetch_all(pool)
                .await?;

        let billing: Vec<Value> = sqlx::query_scalar::<_, Value>(
            r#"SELECT to_jsonb(b) FROM "BillingTransaction" b WHERE b."orderId" = $1"#,
        )
        .bind(&order.id)
        .fetch_all(pool)
        .await?;

        let mut value = serde_json::to_value(&order)?;
        if let Some(object) = value.as_object_mut() {
            object.insert("items".into(), serde_json::to_value(&items)?);
            object.insert("fulfillments".into(), serde_json::to_value(&fulfillments)?);
            object.insert("billingTransactions".into(), Value::Array(billing));
        }

        Ok(Some(value))
    }

    pub async fn cancel_order(
        pool: &PgPool,
        cj: &CjClient,
        order_id: &str,
        reason: Option<&str>,
    ) -> Result<Option<OrderRow>, ApiError> {
        let Some(order) = Self::find_by_id(pool, order_id).await? else {
            tracing::warn!(order_id, "Cancellation requested for unknown order");
            return Ok(None);
        };

        if let Some(supplier_order_id) = &order.supplier_order_id {
            if order.supplier_type == Some(SupplierType::Cj) {
                if let Err(err) = CjOrderService::new(cj)
                    .cancel_order(supplier_order_id)
                    .await
                {
                    tracing::error!(order_id, error = %err, "Failed to cancel order with CJ supplier");
                }
            }
        }

        let updated = sqlx::query_as::<_, OrderRow>(
            r#"UPDATE "Order"
               SET status = 'CANCELLED', "cancelledAt" = NOW(),
                   "manualReviewNotes" = $2, "updatedAt" = NOW()
               WHERE id = $1
               RETURNING *"#,
        )
        .bind(&order.id)
        .bind(
            reason
                .filter(|value| !value.is_empty())
                .unwrap_or("Cancelled"),
        )
        .fetch_one(pool)
        .await?;

        Ok(Some(updated))
    }

    pub async fn set_manual_review(
        pool: &PgPool,
        order_id: &str,
        notes: Option<&str>,
    ) -> Result<OrderRow, ApiError> {
        let updated = sqlx::query_as::<_, OrderRow>(
            r#"UPDATE "Order"
               SET status = 'MANUAL_REVIEW',
                   "manualReviewNotes" = $2, "updatedAt" = NOW()
               WHERE id = $1
               RETURNING *"#,
        )
        .bind(order_id)
        .bind(
            notes
                .filter(|value| !value.is_empty())
                .unwrap_or("Flagged for manual review by admin"),
        )
        .fetch_one(pool)
        .await?;

        Ok(updated)
    }

    pub async fn update_order_address(
        pool: &PgPool,
        order_id: &str,
        address: &crate::validators::order::UpdateOrderAddressInput,
    ) -> Result<OrderRow, ApiError> {
        let shipping_address2 = address
            .shipping_address2
            .clone()
            .filter(|value| !value.is_empty());
        let customer_phone = address
            .customer_phone
            .clone()
            .filter(|value| !value.is_empty());

        let updated = sqlx::query_as::<_, OrderRow>(
            r#"UPDATE "Order" SET
                 "shippingName" = $2,
                 "shippingAddress1" = $3,
                 "shippingAddress2" = $4,
                 "shippingCity" = $5,
                 "shippingProvince" = $6,
                 "shippingZip" = $7,
                 "customerPhone" = $8,
                 "updatedAt" = NOW()
               WHERE id = $1
               RETURNING *"#,
        )
        .bind(order_id)
        .bind(&address.shipping_name)
        .bind(&address.shipping_address1)
        .bind(&shipping_address2)
        .bind(&address.shipping_city)
        .bind(&address.shipping_province)
        .bind(&address.shipping_zip)
        .bind(&customer_phone)
        .fetch_one(pool)
        .await?;

        Ok(updated)
    }

    /// Pulls live CJ status and mirrors it locally. Failures leave the order
    /// untouched, exactly like the Node implementation.
    pub async fn sync_cj_order_status(
        pool: &PgPool,
        cj: &CjClient,
        order_id: &str,
    ) -> Result<Option<OrderRow>, ApiError> {
        let Some(order) = Self::find_by_id(pool, order_id).await? else {
            return Ok(None);
        };

        let supplier_order_id = match order
            .supplier_order_id
            .clone()
            .filter(|value| !value.is_empty())
        {
            Some(value) if order.supplier_type == Some(SupplierType::Cj) => value,
            _ => return Ok(Some(order)),
        };
        let Some(detail) = CjOrderService::new(cj)
            .get_order_detail(&supplier_order_id)
            .await
        else {
            return Ok(Some(order));
        };

        let mut new_status: Option<&str> = None;

        if let Some(track_number) = &detail.track_number {
            new_status = Some("SHIPPED");

            let existing: Option<String> = sqlx::query_scalar(
                r#"SELECT id FROM "Fulfillment" WHERE "orderId" = $1 AND "trackingNumber" = $2 LIMIT 1"#,
            )
            .bind(&order.id)
            .bind(track_number)
            .fetch_optional(pool)
            .await?;

            if existing.is_none() {
                let fulfillment_status = detail
                    .order_status
                    .as_deref()
                    .and_then(FulfillmentStatus::parse)
                    .unwrap_or(FulfillmentStatus::InTransit);

                sqlx::query(
                    r#"INSERT INTO "Fulfillment"
                       (id, "orderId", "supplierType", "trackingNumber", "trackingCompany", status, "syncedToShopify", "createdAt", "updatedAt")
                       VALUES (gen_random_uuid()::text, $1, 'CJ', $2, $3, $4, false, NOW(), NOW())"#,
                )
                .bind(&order.id)
                .bind(track_number)
                .bind(detail.logistic_name.clone().unwrap_or_else(|| "USPS".to_string()))
                .bind(fulfillment_status)
                .execute(pool)
                .await?;
            }
        } else if matches!(
            detail.order_status.as_deref(),
            Some("IN_PROCESS") | Some("PROCESSING")
        ) {
            new_status = Some("SUPPLIER_PROCESSING");
        }

        match new_status {
            Some(status) => {
                let updated = sqlx::query_as::<_, OrderRow>(
                    r#"UPDATE "Order" SET status = $2::"OrderStatus", "updatedAt" = NOW()
                       WHERE id = $1 RETURNING *"#,
                )
                .bind(&order.id)
                .bind(status)
                .fetch_one(pool)
                .await?;
                Ok(Some(updated))
            }
            None => Ok(Some(order)),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn processing_expands_to_three_statuses() {
        let statuses = status_filter("PROCESSING").unwrap();
        assert_eq!(statuses.len(), 3);
        assert!(statuses.contains(&"SUPPLIER_PROCESSING".to_string()));
    }

    #[test]
    fn exact_status_is_preserved() {
        assert_eq!(
            status_filter("SHIPPED").unwrap(),
            vec!["SHIPPED".to_string()]
        );
        assert!(status_filter("").is_none());
    }
}
