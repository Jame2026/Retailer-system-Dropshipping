//! Port of `server/integrations/cj/cj.sandbox.ts`.
//!
//! Used when `CJ_API_KEY` is empty or starts with `sample_`/`dev_`, so the whole
//! order flow can run without supplier credentials.

use rand::Rng;
use serde_json::{json, Value};

pub fn mock_response(endpoint: &str, params: Option<&Value>) -> Value {
    tracing::info!(endpoint, "CJ sandbox mode: returning simulated response");

    let page_num = params
        .and_then(|value| value.get("pageNum"))
        .and_then(Value::as_u64)
        .unwrap_or(1);
    let page_size = params
        .and_then(|value| value.get("pageSize"))
        .and_then(Value::as_u64)
        .unwrap_or(20);

    if endpoint.contains("/product/getCategory") {
        return json!({
            "result": true,
            "code": 200,
            "message": "No Categories Available in Sandbox Mode",
            "data": [],
        });
    }

    if endpoint.contains("/product/globalWarehouseList") {
        return json!({
            "result": true,
            "code": 200,
            "message": "Sandbox Warehouses",
            "data": [{
                "warehouseId": "wh-us-east",
                "warehouseName": "US East Warehouse",
                "countryCode": "US",
                "shippingDays": "3-5"
            }],
        });
    }

    if endpoint.contains("/product/listV2") || endpoint.contains("/product/list") {
        return json!({
            "result": true,
            "code": 200,
            "message": "No products in sandbox mode",
            "data": {
                "list": [],
                "total": 0,
                "pageNum": page_num,
                "pageSize": page_size
            },
        });
    }

    if endpoint.contains("/product/query") {
        return json!({
            "result": true,
            "code": 200,
            "message": "No product query in sandbox mode",
            "data": null,
        });
    }

    if endpoint.contains("/shopping/order/createOrder") {
        let number: u32 = rand::thread_rng().gen_range(10_000_000..100_000_000);
        let order_id = format!("CJ-ORD-{number}");
        return json!({
            "result": true,
            "code": 200,
            "message": "Order created successfully in CJ Dropshipping Factory (Sandbox)",
            "data": {
                "orderId": order_id,
                "orderNumber": order_id,
                "status": "SUCCESS",
                "totalAmount": 16.7
            },
        });
    }

    if endpoint.contains("/logistic/order/queryByOrderNumber") || endpoint.contains("/logistic/") {
        let number: u32 = rand::thread_rng().gen_range(10_000_000..100_000_000);
        let tracking = format!("940011189956{number}");
        let delivery = chrono::Utc::now() + chrono::Duration::days(3);
        return json!({
            "result": true,
            "code": 200,
            "message": "Success (Sandbox Mode)",
            "data": {
                "trackingNumber": tracking,
                "logisticName": "USPS Ground Advantage",
                "shippingStatus": "IN_TRANSIT",
                "deliveryDate": delivery.to_rfc3339()
            },
        });
    }

    json!({
        "result": true,
        "code": 200,
        "message": "Success (Sandbox Mode)",
        "data": { "success": true },
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn product_list_is_empty_in_sandbox() {
        let response = mock_response("/product/listV2", None);
        assert_eq!(response["data"]["total"], 0);
    }

    #[test]
    fn order_create_returns_an_id() {
        let response = mock_response("/shopping/order/createOrderV2", None);
        assert!(response["data"]["orderId"]
            .as_str()
            .unwrap()
            .starts_with("CJ-ORD-"));
    }

    #[test]
    fn unknown_endpoint_is_generic_success() {
        let response = mock_response("/whatever", None);
        assert_eq!(response["data"]["success"], true);
    }
}
