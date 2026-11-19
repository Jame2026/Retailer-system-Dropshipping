//! Port of `server/controllers/shipping.controller.ts` business logic.
//!
//! The Node controller resolves every cart line to a CJ `vid` (explicit vid =>
//! SKU-mapping lookup => CJ product detail => hard-coded fallback), calls
//! `logistic/freightCalculate` and decorates the returned rates for the client.

use serde::Serialize;
use serde_json::{json, Value};
use sqlx::PgPool;

use crate::error::ApiError;
use crate::integrations::suppliers::cj::product::CjProductService;
use crate::integrations::suppliers::cj::{CjClient, CjOrderService};
use crate::modules::products::pricing::PricingService;
use crate::validators::shipping::{CalculateFreightInput, FreightProduct};

/// Fallback vid used by the Node controller when nothing resolves.
pub const DEFAULT_VID: &str = "2610300340461623900";

const DEFAULT_AGING: &str = "7-15";
const DEFAULT_LOGISTIC_NAME: &str = "Standard Line";

/// One enriched freight option. Field names/ordering mirror the Node object.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShippingOption {
    pub logistic_name: String,
    pub logistic_aging: String,
    pub min_days: i64,
    pub max_days: i64,
    pub logistic_price: f64,
    pub total_fee: f64,
    pub carrier_category: &'static str,
    pub tracking_available: bool,
    /// `undefined` in Node is dropped by `JSON.stringify`; skip it here too.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub carrier_tag: Option<&'static str>,
    pub is_best_value: bool,
    pub is_fastest: bool,
}

impl ShippingOption {
    fn new(
        logistic_name: String,
        logistic_aging: String,
        min_days: i64,
        max_days: i64,
        logistic_price: f64,
        total_fee: f64,
        carrier_category: &'static str,
    ) -> Self {
        Self {
            logistic_name,
            logistic_aging,
            min_days,
            max_days,
            logistic_price,
            total_fee,
            carrier_category,
            tracking_available: true,
            carrier_tag: None,
            is_best_value: false,
            is_fastest: false,
        }
    }
}

/// Port of the controller's `calculateFreight` handler.
pub async fn calculate(
    pool: &PgPool,
    client: &CjClient,
    pricing: &PricingService,
    input: CalculateFreightInput,
) -> Result<Vec<ShippingOption>, ApiError> {
    // Resolve products to valid CJ VIDs (promise order preserved in Node).
    let mut resolved = Vec::with_capacity(input.products.len());
    for product in &input.products {
        let vid = resolve_vid(pool, client, pricing, product).await?;
        resolved.push(json!({ "vid": vid, "quantity": product.quantity }));
    }

    // `validated.startCountryCode || 'CN'`: an empty string also falls back.
    let start_country_code = if input.start_country_code.is_empty() {
        "CN"
    } else {
        input.start_country_code.as_str()
    };

    let payload = json!({
        "startCountryCode": start_country_code,
        "endCountryCode": input.end_country_code,
        "products": resolved,
    });

    let data = CjOrderService::new(client)
        .calculate_freight(&payload)
        .await?;

    Ok(enrich(build_options(&data)))
}

/// `p.vid` trimmed => mapping (`storeSku` / `primarySupplierPid` /
/// `primarySupplierSku`) => CJ product detail first variant => default vid.
async fn resolve_vid(
    pool: &PgPool,
    client: &CjClient,
    pricing: &PricingService,
    product: &FreightProduct,
) -> Result<String, ApiError> {
    if let Some(vid) = product
        .vid
        .as_deref()
        .map(str::trim)
        .filter(|vid| !vid.is_empty())
    {
        return Ok(vid.to_string());
    }

    // JS truthiness: `p.pid || p.sku` ignores empty strings.
    let query_key = product
        .pid
        .as_deref()
        .filter(|value| !value.is_empty())
        .or_else(|| product.sku.as_deref().filter(|value| !value.is_empty()));

    if let Some(key) = query_key {
        let mapping_vid = sqlx::query_scalar::<_, Option<String>>(
            r#"SELECT "primarySupplierVid" FROM "SkuMapping"
               WHERE "storeSku" = $1
                  OR "primarySupplierPid" = $1
                  OR "primarySupplierSku" = $1
               LIMIT 1"#,
        )
        .bind(key)
        .fetch_optional(pool)
        .await?
        .flatten();

        if let Some(vid) = mapping_vid.filter(|vid| !vid.is_empty()) {
            return Ok(vid);
        }

        if let Some(pid) = product.pid.as_deref().filter(|value| !value.is_empty()) {
            let detail = CjProductService::new(client, pricing)
                .get_product_detail(pid)
                .await;

            if let Some(vid) = detail
                .as_ref()
                .and_then(|detail| detail.get("variants"))
                .and_then(Value::as_array)
                .and_then(|variants| variants.first())
                .and_then(|variant| variant.get("vid"))
                .and_then(Value::as_str)
                .filter(|vid| !vid.is_empty())
            {
                return Ok(vid.to_string());
            }
        }
    }

    Ok(DEFAULT_VID.to_string())
}

/// Port of `parseDays` from the Node controller (`parseInt` semantics).
fn parse_days(aging: &str) -> (i64, i64) {
    let parts: Vec<&str> = aging.split('-').collect();
    if parts.len() >= 2 {
        if let (Some(min), Some(max)) = (js_parse_int(parts[0]), js_parse_int(parts[1])) {
            return (min, max);
        }
    }

    match js_parse_int(aging) {
        Some(single) => (single, single),
        None => (7, 15),
    }
}

/// `parseInt(value, 10)`: leading whitespace/sign allowed, parses the longest
/// run of ASCII digits and ignores the rest (so `"1e3"` => 1).
fn js_parse_int(value: &str) -> Option<i64> {
    let trimmed = value.trim_start();
    let (sign, rest) = match trimmed.as_bytes().first() {
        Some(b'-') => (-1i64, &trimmed[1..]),
        Some(b'+') => (1i64, &trimmed[1..]),
        _ => (1i64, trimmed),
    };

    let digits: String = rest.chars().take_while(char::is_ascii_digit).collect();
    if digits.is_empty() {
        return None;
    }

    digits.parse::<i64>().ok().map(|value| sign * value)
}

/// Node's carrier buckets, in the same precedence order.
fn categorize_carrier(name: &str, max_days: i64) -> &'static str {
    let name = name.to_lowercase();

    if contains_any(&name, &["dhl", "fedex", "ups", "express"]) {
        "express"
    } else if contains_any(&name, &["usps", "postal", "royal mail"]) {
        "postal"
    } else if contains_any(&name, &["sea", "packet eub"]) || max_days > 20 {
        "economy"
    } else {
        "standard"
    }
}

fn contains_any(haystack: &str, needles: &[&str]) -> bool {
    needles.iter().any(|needle| haystack.contains(needle))
}

fn build_options(data: &Value) -> Vec<ShippingOption> {
    let Some(items) = data.as_array() else {
        return Vec::new();
    };

    let mut options = Vec::with_capacity(items.len());
    for item in items {
        let aging = truthy_str(item.get("logisticAging"))
            .unwrap_or(DEFAULT_AGING)
            .to_string();
        let (min_days, max_days) = parse_days(&aging);

        let name = truthy_str(item.get("logisticName"))
            .unwrap_or(DEFAULT_LOGISTIC_NAME)
            .to_string();

        let total_fee = ["totalPostageFee", "logisticPrice"]
            .iter()
            .find_map(|key| {
                item.get(*key)
                    .filter(|value| is_truthy(value))
                    .and_then(js_number)
            })
            .unwrap_or(0.0);

        let logistic_price = item
            .get("logisticPrice")
            .filter(|value| is_truthy(value))
            .and_then(js_number)
            .unwrap_or(total_fee);

        let carrier_category = categorize_carrier(&name, max_days);

        options.push(ShippingOption::new(
            name,
            aging,
            min_days,
            max_days,
            logistic_price,
            total_fee,
            carrier_category,
        ));
    }

    // Node sorts ascending by totalFee (Array#sort is stable).
    options.sort_by(|left, right| left.total_fee.total_cmp(&right.total_fee));
    options
}

fn enrich(options: Vec<ShippingOption>) -> Vec<ShippingOption> {
    let fastest_name = fastest_name(&options);

    options
        .into_iter()
        .enumerate()
        .map(|(index, mut option)| {
            let is_fastest = fastest_name.as_deref() == Some(option.logistic_name.as_str());
            let name = option.logistic_name.to_lowercase();

            option.carrier_tag = if index == 0 {
                Some("🏆 Best Value")
            } else if is_fastest {
                Some("⚡ Fastest Delivery")
            } else if name.contains("usps") {
                Some("📮 US Postal")
            } else if name.contains("yunexpress") {
                Some("✈️ Air Direct")
            } else {
                None
            };
            option.is_best_value = index == 0;
            option.is_fastest = is_fastest;
            option
        })
        .collect()
}

/// Node's `reduce` starts from `options[0]` and keeps the first option with the
/// strictly smallest `maxDays`.
fn fastest_name(options: &[ShippingOption]) -> Option<String> {
    let mut best: Option<&ShippingOption> = None;
    for option in options {
        match best {
            Some(current) if option.max_days >= current.max_days => {}
            _ => best = Some(option),
        }
    }
    best.map(|option| option.logistic_name.clone())
}

fn truthy_str(value: Option<&Value>) -> Option<&str> {
    value
        .filter(|value| is_truthy(value))
        .and_then(Value::as_str)
}

/// JS `if (value)` truthiness for the JSON scalar cases the CJ API returns.
fn is_truthy(value: &Value) -> bool {
    match value {
        Value::Null => false,
        Value::Bool(flag) => *flag,
        Value::Number(number) => number.as_f64().is_some_and(|number| number != 0.0),
        Value::String(text) => !text.is_empty(),
        Value::Array(_) | Value::Object(_) => true,
    }
}

/// `Number(value)` for the JSON scalar cases returned by CJ.
fn js_number(value: &Value) -> Option<f64> {
    match value {
        Value::Number(number) => number.as_f64(),
        Value::String(text) => {
            let text = text.trim();
            if text.is_empty() {
                Some(0.0)
            } else {
                text.parse::<f64>().ok()
            }
        }
        Value::Bool(flag) => Some(if *flag { 1.0 } else { 0.0 }),
        Value::Null => Some(0.0),
        Value::Array(_) | Value::Object(_) => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_days_range() {
        assert_eq!(parse_days("7-15"), (7, 15));
        assert_eq!(parse_days("5 - 9"), (5, 9));
        assert_eq!(parse_days("10-20 days"), (10, 20));
        assert_eq!(parse_days("3-9-12"), (3, 9));
    }

    #[test]
    fn parse_days_single_and_fallback() {
        assert_eq!(parse_days("12"), (12, 12));
        assert_eq!(parse_days(" 12 "), (12, 12));
        assert_eq!(parse_days("7.9"), (7, 7));
        assert_eq!(parse_days("unknown"), (7, 15));
        assert_eq!(parse_days(""), (7, 15));
        assert_eq!(parse_days("-"), (7, 15));
    }

    #[test]
    fn carrier_categories_match_node() {
        assert_eq!(categorize_carrier("DHL Express", 5), "express");
        assert_eq!(categorize_carrier("FedEx IP", 5), "express");
        assert_eq!(categorize_carrier("UPS Ground", 5), "express");
        assert_eq!(categorize_carrier("USPS Ground Advantage", 8), "postal");
        assert_eq!(categorize_carrier("Royal Mail Tracked", 8), "postal");
        // `/usps|postal|royal mail/i` does not match "China Post".
        assert_eq!(categorize_carrier("China Post", 8), "standard");
        assert_eq!(categorize_carrier("Sea Freight", 8), "economy");
        assert_eq!(categorize_carrier("CJPacket EUB", 8), "economy");
        assert_eq!(categorize_carrier("Standard Line", 25), "economy");
        assert_eq!(categorize_carrier("Standard Line", 15), "standard");
        // `/dhl|fedex|ups|express/i` matches "YunExpress" too.
        assert_eq!(categorize_carrier("YunExpress Global", 12), "express");
    }

    #[test]
    fn express_wins_over_postal() {
        assert_eq!(categorize_carrier("DHL Postal Express", 6), "express");
    }

    #[test]
    fn js_parse_int_matches_javascript() {
        assert_eq!(js_parse_int("12"), Some(12));
        assert_eq!(js_parse_int("  12abc"), Some(12));
        assert_eq!(js_parse_int("-3"), Some(-3));
        assert_eq!(js_parse_int("+4x"), Some(4));
        assert_eq!(js_parse_int("1e3"), Some(1));
        assert_eq!(js_parse_int("abc"), None);
        assert_eq!(js_parse_int(""), None);
    }

    #[test]
    fn enrich_tags_sorted_options() {
        let options = build_options(&json!([
            { "logisticName": "USPS Ground", "logisticAging": "9-14", "logisticPrice": "9.5", "totalPostageFee": "9.5" },
            { "logisticName": "DHL Express", "logisticAging": "3-6", "logisticPrice": 12, "totalPostageFee": 12 },
            { "logisticName": "YunExpress", "logisticAging": "8-18", "logisticPrice": "4.2" }
        ]));
        assert_eq!(
            options
                .iter()
                .map(|option| option.logistic_name.as_str())
                .collect::<Vec<_>>(),
            vec!["YunExpress", "USPS Ground", "DHL Express"]
        );

        let enriched = enrich(options);
        assert_eq!(enriched[0].carrier_tag, Some("🏆 Best Value"));
        assert!(enriched[0].is_best_value);
        assert_eq!(enriched[1].carrier_tag, Some("📮 US Postal"));
        assert_eq!(enriched[2].carrier_tag, Some("⚡ Fastest Delivery"));
        assert!(enriched[2].is_fastest);
    }
}
