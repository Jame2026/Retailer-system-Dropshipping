//! Port of `server/integrations/cj/cj.order.ts`.

use serde_json::{json, Value};

use crate::error::ApiError;
use crate::types::CjCreateOrderPayload;

use super::client::CjClient;

pub struct CjOrderService<'a> {
    client: &'a CjClient,
}

#[derive(Debug, Clone)]
pub struct CjOrderDetail {
    pub order_id: String,
    pub order_status: Option<String>,
    pub track_number: Option<String>,
    pub logistic_name: Option<String>,
    pub tracking_provider: Option<String>,
    pub out_warehouse_time: Option<String>,
    pub raw: Value,
}

impl<'a> CjOrderService<'a> {
    pub fn new(client: &'a CjClient) -> Self {
        Self { client }
    }

    pub async fn create_order(&self, payload: &CjCreateOrderPayload) -> Result<Value, ApiError> {
        tracing::info!(order_number = %payload.order_number, "Submitting order to CJ via createOrderV2");

        let mut body = json!(payload);
        if let Some(object) = body.as_object_mut() {
            object.insert("fromCountryCode".into(), json!("CN"));
            object.insert("logisticName".into(), json!("CJPacket Fast US"));
            object.insert("payType".into(), json!(3));
            object.insert("isSandbox".into(), json!(1));
        }

        let response = self
            .client
            .request(
                "/shopping/order/createOrderV2",
                reqwest::Method::POST,
                Some(&body),
                None,
            )
            .await?;

        Ok(response)
    }

    /// Returns `None` on failure, matching the Node service which logs and continues.
    pub async fn get_order_detail(&self, order_id: &str) -> Option<CjOrderDetail> {
        let params = json!({ "orderId": order_id });
        match self
            .client
            .request(
                "/shopping/order/getOrderDetail",
                reqwest::Method::GET,
                None,
                Some(&params),
            )
            .await
        {
            Ok(response) => {
                let data = response.get("data")?.clone();
                if data.is_null() {
                    return None;
                }
                Some(CjOrderDetail {
                    order_id: data
                        .get("orderId")
                        .and_then(Value::as_str)
                        .unwrap_or(order_id)
                        .to_string(),
                    order_status: data
                        .get("orderStatus")
                        .and_then(Value::as_str)
                        .map(str::to_string),
                    track_number: data
                        .get("trackNumber")
                        .and_then(Value::as_str)
                        .map(str::to_string),
                    logistic_name: data
                        .get("logisticName")
                        .and_then(Value::as_str)
                        .map(str::to_string),
                    tracking_provider: data
                        .get("trackingProvider")
                        .and_then(Value::as_str)
                        .map(str::to_string),
                    out_warehouse_time: data
                        .get("outWarehouseTime")
                        .and_then(Value::as_str)
                        .map(str::to_string),
                    raw: data,
                })
            }
            Err(err) => {
                tracing::error!(order_id, error = %err, "Failed to fetch CJ order details");
                None
            }
        }
    }

    pub async fn get_balance(&self) -> Option<Value> {
        match self
            .client
            .request("/shopping/pay/getBalance", reqwest::Method::GET, None, None)
            .await
        {
            Ok(response) => response
                .get("data")
                .cloned()
                .filter(|value| !value.is_null()),
            Err(err) => {
                tracing::error!(error = %err, "Failed to fetch CJ wallet balance");
                None
            }
        }
    }

    pub async fn cancel_order(&self, order_id: &str) -> Result<Value, ApiError> {
        tracing::info!(order_id, "Cancelling order in CJ via deleteOrder");
        let params = json!({ "orderId": order_id });
        self.client
            .request(
                "/shopping/order/deleteOrder",
                reqwest::Method::DELETE,
                None,
                Some(&params),
            )
            .await
    }

    pub async fn get_tracking_info(&self, order_id: &str) -> Option<Value> {
        if let Some(detail) = self.get_order_detail(order_id).await {
            if let Some(track_number) = detail.track_number {
                return Some(json!({
                    "orderId": order_id,
                    "trackingNumber": track_number,
                    "logisticName": detail.logistic_name
                        .or(detail.tracking_provider)
                        .unwrap_or_else(|| "USPS".to_string()),
                    "shippingStatus": detail.order_status.unwrap_or_else(|| "IN_TRANSIT".to_string()),
                    "deliveryDate": detail.out_warehouse_time,
                }));
            }
        }

        let params = json!({ "orderId": order_id });
        match self
            .client
            .request(
                "/logistic/order/queryByOrderNumber",
                reqwest::Method::GET,
                None,
                Some(&params),
            )
            .await
        {
            Ok(response) => {
                let data = response.get("data")?;
                let tracking = data.get("trackingNumber")?.as_str()?;
                Some(json!({
                    "orderId": order_id,
                    "trackingNumber": tracking,
                    "logisticName": data.get("logisticName").and_then(Value::as_str).unwrap_or("USPS"),
                    "shippingStatus": data.get("shippingStatus").and_then(Value::as_str).unwrap_or("IN_TRANSIT"),
                    "deliveryDate": data.get("deliveryDate").and_then(Value::as_str),
                }))
            }
            Err(err) => {
                tracing::error!(order_id, error = %err, "Failed to query CJ logistics tracking");
                None
            }
        }
    }

    pub async fn calculate_freight(&self, params: &Value) -> Result<Value, ApiError> {
        let body = json!({
            "startCountryCode": params.get("startCountryCode").and_then(Value::as_str).unwrap_or("CN"),
            "endCountryCode": params.get("endCountryCode").and_then(Value::as_str).unwrap_or("US"),
            "products": params.get("products").cloned().unwrap_or_else(|| json!([])),
        });

        let response = self
            .client
            .request(
                "/logistic/freightCalculate",
                reqwest::Method::POST,
                Some(&body),
                None,
            )
            .await?;

        Ok(response.get("data").cloned().unwrap_or(Value::Null))
    }
}
