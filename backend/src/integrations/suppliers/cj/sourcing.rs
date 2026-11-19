//! Port of `server/integrations/cj/cj.sourcing.ts`.
//!
//! Kept faithful to the Node service:
//! * sourcing submissions default the same placeholder fields the Node client
//!   sends and omit `targetPrice` when it is absent;
//! * `querySourcingList` swallows failures and returns an empty list;
//! * `searchProduct` normalizes `/product/list` into the shape the client
//!   consumes (`list`/`total`/`pageNum`/`pageSize`);
//! * sandbox responses come from `CjClient::request` unchanged.

use serde_json::{json, Map, Value};

use crate::error::ApiError;
use crate::types::CjSourcingQueryPayload;

use super::client::CjClient;

const FALLBACK_IMAGE: &str =
    "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80";
const DEFAULT_PRODUCT_NAME: &str = "Custom Sourced Product";
const DEFAULT_REMARK: &str = "Sourced via Dropship Manager";
const DEFAULT_PRICE: f64 = 10.0;
const DEFAULT_SHIPPING_PRICE: f64 = 3.5;
const DEFAULT_ORIGIN: &str = "CJ Dropshipping Warehouse";

pub struct CjSourcingService<'a> {
    client: &'a CjClient,
}

impl<'a> CjSourcingService<'a> {
    pub fn new(client: &'a CjClient) -> Self {
        Self { client }
    }

    /// `POST /product/sourcing/create`.
    pub async fn create_sourcing_query(
        &self,
        payload: &CjSourcingQueryPayload,
    ) -> Result<Value, ApiError> {
        tracing::info!(
            product_url = %payload.product_url,
            "Submitting sourcing request to CJ Dropshipping via /product/sourcing/create"
        );

        let mut body = Map::new();
        body.insert("productUrl".into(), json!(payload.product_url));
        body.insert(
            "productName".into(),
            json!(non_empty_text(payload.product_name.as_deref()).unwrap_or(DEFAULT_PRODUCT_NAME)),
        );
        body.insert(
            "productImage".into(),
            json!(non_empty_text(payload.product_image.as_deref()).unwrap_or(FALLBACK_IMAGE)),
        );
        // Node passes `undefined`, which axios drops from the JSON body.
        if let Some(target_price) = payload.target_price {
            body.insert("targetPrice".into(), json!(target_price));
        }
        body.insert(
            "estimatedDailyOrders".into(),
            json!(payload
                .estimated_daily_orders
                .filter(|value| *value > 0)
                .unwrap_or(10)),
        );
        body.insert(
            "remark".into(),
            json!(non_empty_text(payload.notes.as_deref()).unwrap_or(DEFAULT_REMARK)),
        );

        let response = self
            .client
            .request(
                "/product/sourcing/create",
                reqwest::Method::POST,
                Some(&Value::Object(body)),
                None,
            )
            .await
            .map_err(|error| {
                tracing::error!(error = %error, "Failed to create CJ sourcing query");
                error
            })?;

        Ok(response)
    }

    /// `GET /product/sourcing/queryList`. Returns `[]` on any failure, matching
    /// the Node service's catch block.
    pub async fn query_sourcing_list(&self, source_ids: &[String]) -> Vec<Value> {
        if source_ids.is_empty() {
            return Vec::new();
        }

        let params = json!({ "sourceIds": source_ids.join(",") });

        match self
            .client
            .request(
                "/product/sourcing/queryList",
                reqwest::Method::GET,
                None,
                Some(&params),
            )
            .await
        {
            Ok(response) => response
                .get("data")
                .and_then(Value::as_array)
                .cloned()
                .unwrap_or_default(),
            Err(error) => {
                tracing::warn!(error = %error, "Failed to query CJ sourcing list");
                Vec::new()
            }
        }
    }

    /// `GET /product/list`, normalized for the sourcing storefront.
    pub async fn search_product(
        &self,
        keyword: &str,
        page_num: i64,
        page_size: i64,
    ) -> Result<Value, ApiError> {
        tracing::info!(
            keyword,
            page_num,
            page_size,
            "Searching products on CJ Dropshipping"
        );

        let params = json!({
            "productName": keyword,
            "pageNum": page_num,
            "pageSize": page_size,
        });

        let response = self
            .client
            .request("/product/list", reqwest::Method::GET, None, Some(&params))
            .await
            .map_err(|error| {
                tracing::error!(error = %error, keyword, "Failed to search CJ products");
                error
            })?;

        Ok(normalize_search_response(&response, page_num, page_size))
    }

    /// `GET /product/query` returning the raw CJ payload.
    pub async fn get_product_details(&self, pid: &str) -> Result<Value, ApiError> {
        let params = json!({ "pid": pid });

        let response = self
            .client
            .request("/product/query", reqwest::Method::GET, None, Some(&params))
            .await
            .map_err(|error| {
                tracing::error!(error = %error, pid, "Failed to get CJ product details");
                error
            })?;

        Ok(response.get("data").cloned().unwrap_or(Value::Null))
    }
}

/// Mirrors `response?.data?.list || response?.data?.content || []` followed by
/// the Node per-item normalization plus the `||` defaults on the paging fields.
pub fn normalize_search_response(response: &Value, page_num: i64, page_size: i64) -> Value {
    let data = response.get("data");
    let raw_list = data
        .and_then(|data| data.get("list"))
        .and_then(Value::as_array)
        .or_else(|| {
            data.and_then(|data| data.get("content"))
                .and_then(Value::as_array)
        });

    let list: Vec<Value> = raw_list
        .map(|items| items.iter().map(normalize_search_item).collect())
        .unwrap_or_default();

    let total = truthy_int(data.and_then(|data| data.get("total")), list.len() as i64);
    let page_num = truthy_int(data.and_then(|data| data.get("pageNum")), page_num);
    let page_size = truthy_int(data.and_then(|data| data.get("pageSize")), page_size);

    json!({
        "list": list,
        "total": total,
        "pageNum": page_num,
        "pageSize": page_size,
    })
}

pub fn normalize_search_item(item: &Value) -> Value {
    let sku = truthy_string(item.get("productSku"))
        .or_else(|| truthy_string(item.get("sku")))
        .unwrap_or_default();

    let pid = truthy_string(item.get("pid"))
        .or_else(|| truthy_string(item.get("id")))
        .unwrap_or_else(|| format!("cj-{sku}"));

    json!({
        "pid": pid,
        "sku": sku,
        "productName": extract_title(item).unwrap_or_else(|| "CJ Dropship Product".to_string()),
        "productImage": truthy_string(item.get("productImage"))
            .or_else(|| truthy_string(item.get("bigImage")))
            .unwrap_or_else(|| FALLBACK_IMAGE.to_string()),
        "sellPrice": extract_sell_price(item.get("sellPrice")),
        "shippingPrice": DEFAULT_SHIPPING_PRICE,
        "origin": DEFAULT_ORIGIN,
        "categoryName": truthy_string(item.get("categoryName"))
            .unwrap_or_else(|| "General".to_string()),
    })
}

/// `item.productNameEn || item.nameEn`, then the bracketed-translation
/// fallback on `item.productName`. Returns `None` when Node would leave the
/// title undefined.
fn extract_title(item: &Value) -> Option<String> {
    if let Some(title) = truthy_string(item.get("productNameEn")) {
        return Some(title);
    }
    if let Some(title) = truthy_string(item.get("nameEn")) {
        return Some(title);
    }

    let raw = truthy_string(item.get("productName"))?;

    if raw.starts_with('[') && raw.ends_with(']') {
        if let Ok(Value::Array(values)) = serde_json::from_str::<Value>(&raw) {
            return values.first().and_then(|value| truthy_string(Some(value)));
        }
    }

    Some(raw)
}

/// Node: number `sellPrice` wins, otherwise the first `/[\d.]+/` match of a
/// string is parsed, otherwise 10.0.
fn extract_sell_price(value: Option<&Value>) -> f64 {
    match value {
        Some(Value::Number(number)) => number.as_f64().unwrap_or(DEFAULT_PRICE),
        Some(Value::String(text)) => {
            let mut token = String::new();
            let mut started = false;
            for ch in text.chars() {
                if ch.is_ascii_digit() || ch == '.' {
                    token.push(ch);
                    started = true;
                } else if started {
                    break;
                }
            }

            if token.is_empty() {
                return DEFAULT_PRICE;
            }

            token
                .parse::<f64>()
                .ok()
                .filter(|value| value.is_finite())
                .unwrap_or(DEFAULT_PRICE)
        }
        _ => DEFAULT_PRICE,
    }
}

/// JavaScript truthiness for the string/number values CJ returns.
fn truthy_string(value: Option<&Value>) -> Option<String> {
    match value? {
        Value::String(text) if !text.is_empty() => Some(text.clone()),
        Value::Number(number) => Some(number.to_string()),
        Value::Bool(flag) => Some(flag.to_string()),
        _ => None,
    }
}

/// `value || default` for `Option<String>` request fields.
fn non_empty_text(value: Option<&str>) -> Option<&str> {
    value.filter(|text| !text.is_empty())
}

/// `value || fallback` for integer paging fields.
fn truthy_int(value: Option<&Value>, fallback: i64) -> i64 {
    let parsed = match value {
        Some(Value::Number(number)) => number.as_i64(),
        Some(Value::String(text)) => text.parse::<i64>().ok(),
        _ => None,
    };

    parsed.filter(|value| *value != 0).unwrap_or(fallback)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn titles_follow_node_fallbacks() {
        assert_eq!(
            extract_title(&json!({ "productNameEn": "English", "nameEn": "Other" })),
            Some("English".to_string())
        );
        assert_eq!(
            extract_title(&json!({ "productName": r#"["First","Second"]"# })),
            Some("First".to_string())
        );
        assert_eq!(
            extract_title(&json!({ "productName": "Plain" })),
            Some("Plain".to_string())
        );
        assert_eq!(extract_title(&json!({ "productName": "[]" })), None);
        assert_eq!(extract_title(&json!({})), None);
    }

    #[test]
    fn price_matches_node_number_and_string_paths() {
        assert_eq!(extract_sell_price(Some(&json!(12.5))), 12.5);
        assert_eq!(extract_sell_price(Some(&json!("US $8.99 / piece"))), 8.99);
        assert_eq!(extract_sell_price(Some(&json!("no price"))), 10.0);
        assert_eq!(extract_sell_price(Some(&json!("."))), 10.0);
        assert_eq!(extract_sell_price(None), 10.0);
    }

    #[test]
    fn items_are_normalized_like_node() {
        let item = json!({
            "productSku": "SKU-1",
            "sellPrice": "7.25 USD",
            "categoryName": "Lamps",
        });
        let normalized = normalize_search_item(&item);

        assert_eq!(normalized["pid"], json!("cj-SKU-1"));
        assert_eq!(normalized["sku"], json!("SKU-1"));
        assert_eq!(normalized["productName"], json!("CJ Dropship Product"));
        assert_eq!(normalized["sellPrice"], json!(7.25));
        assert_eq!(normalized["shippingPrice"], json!(3.5));
        assert_eq!(normalized["origin"], json!("CJ Dropshipping Warehouse"));
        assert_eq!(normalized["categoryName"], json!("Lamps"));
        assert_eq!(normalized["productImage"], json!(FALLBACK_IMAGE));
    }

    #[test]
    fn list_response_uses_node_defaults() {
        let response = json!({
            "data": {
                "list": [{ "pid": "pid-1", "productNameEn": "Lamp", "sellPrice": 5 }],
                "total": 0,
                "pageNum": 0,
            }
        });

        let normalized = normalize_search_response(&response, 2, 20);
        assert_eq!(normalized["total"], json!(1));
        assert_eq!(normalized["pageNum"], json!(2));
        assert_eq!(normalized["pageSize"], json!(20));
        assert_eq!(normalized["list"].as_array().unwrap().len(), 1);
    }

    #[test]
    fn list_response_falls_back_to_content_and_empty_list() {
        let response = json!({ "data": { "content": [{ "id": "id-1" }] } });
        let normalized = normalize_search_response(&response, 1, 20);
        assert_eq!(normalized["list"][0]["pid"], json!("id-1"));

        let empty = normalize_search_response(&json!({ "data": null }), 3, 10);
        assert_eq!(empty["list"], json!([]));
        assert_eq!(empty["total"], json!(0));
        assert_eq!(empty["pageNum"], json!(3));
    }
}
