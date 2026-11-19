//! Port of `server/services/order.dispatcher.ts`.
//!
//! Dispatch is deliberately non-throwing from the supplier's point of view: a
//! failed CJ/Zendrop call is persisted as `FAILED_BILLING` (balance/payment
//! errors) or `MANUAL_REVIEW`, with `retryCount` incremented, instead of
//! bubbling to the caller. Only missing orders and database errors propagate.

use serde_json::{json, Map, Value};
use sqlx::PgPool;

use crate::config::constants;
use crate::error::ApiError;
use crate::integrations::suppliers::cj::product::CjProductService;
use crate::integrations::suppliers::cj::CjOrderService;
use crate::modules::suppliers::mapping::MappingService;
use crate::modules::AppState;
use crate::types::{CjCreateOrderPayload, CjCreateOrderProduct, OrderStatus, SupplierType};

use super::helpers::{is_cj_variant_id, js_string, js_truthy};
use super::service::{OrderItemRow, OrderRow};

struct ResolvedItem {
    item: OrderItemRow,
    supplier: SupplierType,
    sku: String,
    vid: Option<String>,
}

fn choose_target_supplier(
    force: Option<SupplierType>,
    first: Option<SupplierType>,
) -> SupplierType {
    force.or(first).unwrap_or(SupplierType::Cj)
}

fn first_non_empty_string(data: &Value, keys: &[&str]) -> Option<String> {
    keys.iter().find_map(|key| {
        data.get(*key)
            .and_then(Value::as_str)
            .filter(|value| !value.is_empty())
            .map(str::to_string)
    })
}

fn cj_supplier_cost(data: &Value) -> Option<f64> {
    let order_amount = data
        .get("orderAmount")
        .and_then(Value::as_f64)
        .filter(|value| *value != 0.0);
    let parts = data
        .get("productAmount")
        .and_then(Value::as_f64)
        .unwrap_or(0.0)
        + data
            .get("postageAmount")
            .and_then(Value::as_f64)
            .unwrap_or(0.0);

    order_amount.or(if parts != 0.0 { Some(parts) } else { None })
}

fn supplier_from_resolved(supplier: &str) -> SupplierType {
    SupplierType::parse(supplier).unwrap_or(SupplierType::Cj)
}

async fn mark_failure(
    pool: &PgPool,
    order_id: &str,
    message: &str,
) -> Result<Option<OrderRow>, ApiError> {
    tracing::error!(
        order_id,
        error = message,
        "Failed to dispatch order to supplier"
    );

    let lower = message.to_lowercase();
    let status = if lower.contains("balance") || lower.contains("payment") {
        OrderStatus::FailedBilling
    } else {
        OrderStatus::ManualReview
    };

    let updated = sqlx::query_as::<_, OrderRow>(
        r#"UPDATE "Order"
           SET status = $2::"OrderStatus",
               "retryCount" = "retryCount" + 1,
               "lastErrorReason" = $3,
               "updatedAt" = NOW()
           WHERE id = $1
           RETURNING *"#,
    )
    .bind(order_id)
    .bind(status.as_str())
    .bind(message)
    .fetch_one(pool)
    .await?;

    Ok(Some(updated))
}

async fn resolve_vids(state: &AppState, items: &mut [ResolvedItem]) {
    for resolved in items {
        let has_vid = resolved
            .vid
            .as_deref()
            .map(|value| !value.is_empty())
            .unwrap_or(false);
        if has_vid {
            continue;
        }

        if is_cj_variant_id(&resolved.item.external_variant_id) {
            resolved.vid = Some(resolved.item.external_variant_id.clone());
            continue;
        }

        let pid_or_sku = resolved
            .sku
            .strip_prefix("CJ-")
            .unwrap_or(&resolved.sku)
            .to_string();

        let Some(detail) = CjProductService::new(&state.cj, &state.pricing)
            .get_product_detail(&pid_or_sku)
            .await
        else {
            continue;
        };

        let variants = detail
            .get("variants")
            .and_then(Value::as_array)
            .filter(|list| !list.is_empty());

        let Some(variants) = variants else {
            continue;
        };

        let matched = variants
            .iter()
            .find(|variant| {
                variant
                    .get("variantSku")
                    .and_then(Value::as_str)
                    .map(|sku| sku == resolved.sku || sku == resolved.item.store_sku)
                    .unwrap_or(false)
            })
            .or_else(|| variants.first());

        if let Some(vid) = matched
            .and_then(|variant| variant.get("vid"))
            .and_then(Value::as_str)
        {
            resolved.vid = Some(vid.to_string());
        }
    }
}

fn zendrop_payload(order: &OrderRow, items: &[ResolvedItem]) -> Value {
    let mut shipping = Map::new();
    shipping.insert("name".into(), json!(order.shipping_name));
    shipping.insert("address1".into(), json!(order.shipping_address1));
    if let Some(address2) = order
        .shipping_address2
        .as_deref()
        .filter(|value| !value.is_empty())
    {
        shipping.insert("address2".into(), json!(address2));
    }
    shipping.insert("city".into(), json!(order.shipping_city));
    shipping.insert("province".into(), json!(order.shipping_province));
    shipping.insert("zip".into(), json!(order.shipping_zip));
    shipping.insert("country".into(), json!(order.shipping_country_code));
    if let Some(phone) = order
        .customer_phone
        .as_deref()
        .filter(|value| !value.is_empty())
    {
        shipping.insert("phone".into(), json!(phone));
    }

    let line_items: Vec<Value> = items
        .iter()
        .map(|resolved| {
            json!({
                "sku": resolved.sku,
                "quantity": resolved.item.quantity,
            })
        })
        .collect();

    json!({
        "order_id": order.order_number,
        "shipping_address": shipping,
        "line_items": line_items,
    })
}

/// Dispatches one order to its supplier, applying `force_supplier` when given.
///
/// Mirrors the Node return value: the order returned by the last successful
/// update, the stale order when it was already dispatched, or the order
/// returned by the failure update.
pub async fn dispatch_order_to_supplier(
    state: &AppState,
    order_id: &str,
    force_supplier: Option<SupplierType>,
) -> Result<Option<OrderRow>, ApiError> {
    let pool = state.db()?;

    let Some(order) = super::service::OrderService::find_by_id(pool, order_id).await? else {
        return Err(ApiError::internal(format!("Order {order_id} not found")));
    };

    if matches!(
        order.status,
        OrderStatus::DispatchedToSupplier | OrderStatus::Shipped
    ) {
        tracing::info!(order_id, "Order already dispatched, skipping");
        return Ok(Some(order));
    }

    let items: Vec<OrderItemRow> =
        sqlx::query_as(r#"SELECT * FROM "OrderItem" WHERE "orderId" = $1"#)
            .bind(&order.id)
            .fetch_all(pool)
            .await?;

    let mut resolved_items: Vec<ResolvedItem> = Vec::with_capacity(items.len());

    for item in items {
        let resolved = MappingService::resolve_sku(
            pool,
            &item.store_sku,
            force_supplier == Some(SupplierType::Zendrop),
        )
        .await?;

        if resolved.supplier_sku.trim().is_empty() {
            sqlx::query(
                r#"UPDATE "Order"
                   SET status = 'MANUAL_REVIEW', "lastErrorReason" = $2, "updatedAt" = NOW()
                   WHERE id = $1"#,
            )
            .bind(&order.id)
            .bind(format!("Unmapped SKU: {}", item.store_sku))
            .execute(pool)
            .await?;

            tracing::warn!(
                order_id = %order.id,
                store_sku = %item.store_sku,
                "Unmapped SKU found during dispatch, moved to MANUAL_REVIEW"
            );
            return Ok(Some(order));
        }

        resolved_items.push(ResolvedItem {
            supplier: supplier_from_resolved(&resolved.supplier),
            sku: resolved.supplier_sku,
            vid: resolved.supplier_vid,
            item,
        });
    }

    let target_supplier = choose_target_supplier(
        force_supplier,
        resolved_items.first().map(|resolved| resolved.supplier),
    );

    if target_supplier == SupplierType::Cj {
        resolve_vids(state, &mut resolved_items).await;

        let products: Vec<CjCreateOrderProduct> = resolved_items
            .iter()
            .map(|resolved| {
                let vid = resolved.vid.as_deref().filter(|value| !value.is_empty());
                let sku = if !resolved.sku.is_empty() && vid.is_none() {
                    Some(resolved.sku.clone())
                } else {
                    None
                };
                CjCreateOrderProduct {
                    vid: Some(vid.unwrap_or(&resolved.sku).to_string()),
                    sku,
                    quantity: resolved.item.quantity,
                }
            })
            .collect();

        let shipping_address = match order
            .shipping_address2
            .as_deref()
            .filter(|value| !value.is_empty())
        {
            Some(address2) => format!("{} {}", order.shipping_address1, address2),
            None => order.shipping_address1.clone(),
        };

        let payload = CjCreateOrderPayload {
            order_number: order.order_number.clone(),
            shipping_country_code: order.shipping_country_code.clone(),
            shipping_country: order.shipping_country.clone(),
            shipping_province: order.shipping_province.clone(),
            shipping_city: order.shipping_city.clone(),
            shipping_address,
            shipping_address2: None,
            shipping_customer_name: order.shipping_name.clone(),
            shipping_zip: order.shipping_zip.clone(),
            shipping_phone: order
                .customer_phone
                .clone()
                .filter(|value| !value.is_empty())
                .unwrap_or_else(|| "+10000000000".to_string()),
            email: Some(if order.customer_email.is_empty() {
                "customer@example.com".to_string()
            } else {
                order.customer_email.clone()
            }),
            from_country_code: Some("CN".to_string()),
            logistic_name: Some("CJPacket Fast US".to_string()),
            pay_type: Some(3),
            is_sandbox: Some(1),
            remark: None,
            products,
        };

        let response = CjOrderService::new(&state.cj).create_order(&payload).await;

        let response = match response {
            Ok(response) => response,
            Err(err) => return mark_failure(pool, &order.id, &err.to_string()).await,
        };

        let result = response.get("result").map(js_truthy).unwrap_or(false);
        let data = response.get("data").filter(|value| js_truthy(value));

        let (Some(data), true) = (data, result) else {
            let message = response
                .get("message")
                .and_then(Value::as_str)
                .filter(|value| !value.is_empty())
                .unwrap_or("CJ API returned failure status");
            return mark_failure(pool, &order.id, message).await;
        };

        let supplier_cost = cj_supplier_cost(data);
        let supplier_order_id = data
            .get("orderId")
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_string();
        let supplier_order_number =
            first_non_empty_string(data, &["orderNum", "orderNumber", "cjOrderCode"]);

        let updated = sqlx::query_as::<_, OrderRow>(
            r#"UPDATE "Order"
               SET status = 'DISPATCHED_TO_SUPPLIER',
                   "supplierType" = 'CJ',
                   "supplierOrderId" = $2,
                   "supplierOrderNumber" = $3,
                   "supplierTotalCost" = $4,
                   "dispatchedAt" = NOW(),
                   "lastErrorReason" = NULL,
                   "updatedAt" = NOW()
               WHERE id = $1
               RETURNING *"#,
        )
        .bind(&order.id)
        .bind(&supplier_order_id)
        .bind(&supplier_order_number)
        .bind(supplier_cost)
        .fetch_one(pool)
        .await?;

        tracing::info!(
            order_id = %order.id,
            cj_order_id = %supplier_order_id,
            "Order successfully dispatched to CJ"
        );

        return Ok(Some(updated));
    }

    let response = state
        .zendrop
        .create_order(&zendrop_payload(&order, &resolved_items))
        .await;

    let success = response.get("success").map(js_truthy).unwrap_or(false);

    if !success {
        let message = response
            .get("error")
            .and_then(Value::as_str)
            .filter(|value| !value.is_empty())
            .unwrap_or("Zendrop API returned error");
        return mark_failure(pool, &order.id, message).await;
    }

    let supplier_order_id = response.get("order_id").map(js_string).unwrap_or_default();
    let supplier_total_cost = response.get("total").and_then(Value::as_f64);

    let updated = sqlx::query_as::<_, OrderRow>(
        r#"UPDATE "Order"
           SET status = 'DISPATCHED_TO_SUPPLIER',
               "supplierType" = 'ZENDROP',
               "supplierOrderId" = $2,
               "supplierTotalCost" = $3,
               "dispatchedAt" = NOW(),
               "lastErrorReason" = NULL,
               "updatedAt" = NOW()
           WHERE id = $1
           RETURNING *"#,
    )
    .bind(&order.id)
    .bind(&supplier_order_id)
    .bind(supplier_total_cost)
    .fetch_one(pool)
    .await?;

    Ok(Some(updated))
}

/// Job entrypoint: dispatches one order using its primary supplier.
pub async fn dispatch_order(state: &AppState, order_id: &str) -> Result<(), ApiError> {
    dispatch_order_to_supplier(state, order_id, None)
        .await
        .map(|_| ())
}

/// Job entrypoint: releases up to 50 expired `PENDING_HOLD` orders.
pub async fn release_expired_holds(state: &AppState) -> Result<u64, ApiError> {
    let pool = state.db()?;

    let eligible: Vec<OrderRow> = sqlx::query_as(
        r#"SELECT * FROM "Order"
           WHERE status = 'PENDING_HOLD' AND "holdExpiresAt" <= NOW()
           LIMIT 50"#,
    )
    .fetch_all(pool)
    .await?;

    if eligible.is_empty() {
        tracing::debug!("No expired hold orders pending release");
        return Ok(0);
    }

    tracing::info!(
        count = eligible.len(),
        "Releasing buffered orders to supplier"
    );

    let mut released = 0u64;

    for order in eligible {
        let update = sqlx::query(
            r#"UPDATE "Order"
               SET status = 'PROCESSING', "releasedAt" = NOW(), "updatedAt" = NOW()
               WHERE id = $1"#,
        )
        .bind(&order.id)
        .execute(pool)
        .await;

        if let Err(err) = update {
            tracing::error!(
                order_id = %order.id,
                error = %err,
                "Failed releasing buffered order to supplier"
            );
            continue;
        }

        match dispatch_order_to_supplier(state, &order.id, None).await {
            Ok(_) => released += 1,
            Err(err) => tracing::error!(
                order_id = %order.id,
                error = %err,
                "Failed releasing buffered order to supplier"
            ),
        }
    }

    Ok(released)
}

/// Job entrypoint: retries up to 20 `FAILED_BILLING` orders below the retry cap.
/// Returns the number of orders attempted.
pub async fn retry_failed_billing(state: &AppState) -> Result<u64, ApiError> {
    let pool = state.db()?;

    let order_ids: Vec<String> = sqlx::query_scalar(
        r#"SELECT id FROM "Order"
           WHERE status = 'FAILED_BILLING' AND "retryCount" < $1
           LIMIT 20"#,
    )
    .bind(constants::MAX_RETRY_ATTEMPTS)
    .fetch_all(pool)
    .await?;

    if order_ids.is_empty() {
        tracing::debug!("No orders currently stuck in FAILED_BILLING");
        return Ok(0);
    }

    tracing::info!(
        count = order_ids.len(),
        "Attempting retry for failed billing orders"
    );

    let mut attempted = 0u64;

    for order_id in order_ids {
        attempted += 1;
        if let Err(err) = dispatch_order_to_supplier(state, &order_id, None).await {
            tracing::error!(order_id = %order_id, error = %err, "Retry billing attempt failed");
        }
    }

    Ok(attempted)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn force_supplier_wins_over_resolved_primary() {
        assert_eq!(
            choose_target_supplier(Some(SupplierType::Zendrop), Some(SupplierType::Cj)),
            SupplierType::Zendrop
        );
        assert_eq!(
            choose_target_supplier(None, Some(SupplierType::Custom)),
            SupplierType::Custom
        );
        assert_eq!(choose_target_supplier(None, None), SupplierType::Cj);
    }

    #[test]
    fn supplier_label_parsing_falls_back_to_cj() {
        assert_eq!(supplier_from_resolved("ZENDROP"), SupplierType::Zendrop);
        assert_eq!(supplier_from_resolved("NOPE"), SupplierType::Cj);
    }

    #[test]
    fn cj_order_numbers_use_node_or_chain() {
        let data = json!({ "orderNum": "", "orderNumber": null, "cjOrderCode": "CJ123" });
        assert_eq!(
            first_non_empty_string(&data, &["orderNum", "orderNumber", "cjOrderCode"]),
            Some("CJ123".to_string())
        );
        assert_eq!(
            first_non_empty_string(&json!({ "orderNum": "N1" }), &["orderNum", "cjOrderCode"]),
            Some("N1".to_string())
        );
    }

    #[test]
    fn cj_cost_prefers_order_amount_then_sums_parts() {
        assert_eq!(
            cj_supplier_cost(
                &json!({ "orderAmount": 12.5, "productAmount": 1, "postageAmount": 2 })
            ),
            Some(12.5)
        );
        assert_eq!(
            cj_supplier_cost(&json!({ "orderAmount": 0, "productAmount": 1, "postageAmount": 2 })),
            Some(3.0)
        );
        assert_eq!(cj_supplier_cost(&json!({})), None);
    }
}
