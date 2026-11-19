//! Port of `server/services/catalog.service.ts` plus the catalog-specific
//! parts of `server/services/mapping.service.ts` (CJ list ↔ DB mapping merge)
//! and the `AppSetting` handling from `catalog.controller.ts`.
//!
//! The Node code computes with JavaScript numbers (`Math.round`, `||`
//! defaulting) and serialises them as JSON numbers, so all arithmetic here is
//! `f64` and the JS coercion rules are reproduced explicitly.

use std::collections::HashMap;

use serde_json::{json, Map, Value};
use sqlx::PgPool;

use crate::config::AppConfig;
use crate::error::ApiError;
use crate::integrations::suppliers::cj::product::CjProductService;
use crate::modules::products::pricing::{PricingCalculationInput, PricingService};
use crate::modules::suppliers::mapping::{MappingService, SkuMappingRow};

const DEFAULT_BRAND: &str = "CJ Factory Wholesale";
const DEFAULT_RATING: f64 = 4.8;
const FALLBACK_IMAGE: &str =
    "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80";

/// `StorefrontFilterOptions` from the Node service. `brand` is accepted but,
/// like the Node implementation, never affects the CJ query.
#[derive(Debug, Clone, Default)]
pub struct StorefrontFilterOptions {
    pub category: Option<String>,
    pub tag: Option<String>,
    pub search: Option<String>,
    pub min_price: Option<f64>,
    pub max_price: Option<f64>,
    pub brand: Option<String>,
    pub sort_by: String,
    pub page: i64,
    pub limit: i64,
}

/// JavaScript `Math.round`: half up towards +Infinity.
fn js_round(value: f64) -> f64 {
    (value + 0.5).floor()
}

fn js_round_cents(value: f64) -> f64 {
    js_round(value * 100.0) / 100.0
}

fn last_chars(value: &str, count: usize) -> String {
    let chars: Vec<char> = value.chars().collect();
    let start = chars.len().saturating_sub(count);
    chars[start..].iter().collect()
}

fn as_str(value: &Value) -> Option<&str> {
    value.as_str().filter(|text| !text.is_empty())
}

fn field<'a>(value: &'a Value, key: &str) -> Option<&'a str> {
    value.get(key).and_then(as_str)
}

fn field_f64(value: &Value, key: &str) -> Option<f64> {
    value.get(key).and_then(Value::as_f64)
}

fn js_truthy(value: &Value) -> bool {
    match value {
        Value::Null => false,
        Value::Bool(flag) => *flag,
        Value::Number(number) => number.as_f64().map(|n| n != 0.0).unwrap_or(false),
        Value::String(text) => !text.is_empty(),
        // Arrays and objects are truthy in JavaScript, even when empty.
        Value::Array(_) | Value::Object(_) => true,
    }
}

fn js_string(value: &Value) -> String {
    match value {
        Value::String(text) => text.clone(),
        Value::Bool(flag) => flag.to_string(),
        Value::Number(number) => js_number_to_string(number.as_f64().unwrap_or_default()),
        Value::Null => "null".to_string(),
        Value::Array(items) => items
            .iter()
            .map(|item| match item {
                Value::Null => String::new(),
                other => js_string(other),
            })
            .collect::<Vec<_>>()
            .join(","),
        Value::Object(_) => "[object Object]".to_string(),
    }
}

/// `Number(value)`, with `None` standing in for JavaScript's NaN.
pub(crate) fn js_number(value: Option<&Value>) -> Option<f64> {
    match value? {
        Value::Null => Some(0.0),
        Value::Bool(flag) => Some(if *flag { 1.0 } else { 0.0 }),
        Value::Number(number) => Some(number.as_f64()?),
        Value::String(text) => {
            let trimmed = text.trim();
            if trimmed.is_empty() {
                Some(0.0)
            } else {
                trimmed
                    .parse::<f64>()
                    .ok()
                    .filter(|number| number.is_finite())
            }
        }
        Value::Array(items) => match items.as_slice() {
            [] => Some(0.0),
            [single] => js_number(Some(single)),
            _ => None,
        },
        Value::Object(_) => None,
    }
}

/// `Number(value) || fallback`.
pub(crate) fn js_number_or(value: Option<&Value>, fallback: f64) -> f64 {
    match js_number(value) {
        Some(number) if number != 0.0 => number,
        _ => fallback,
    }
}

/// `Boolean(value)`.
pub(crate) fn js_boolean(value: Option<&Value>) -> bool {
    value.map(js_truthy).unwrap_or(false)
}

/// `String(value || fallback)`. The falsy check happens before stringification,
/// matching `String(m[key] || fallback)` in the controller.
fn js_string_or(value: Option<&Value>, fallback: &str) -> String {
    match value {
        Some(value) if js_truthy(value) => js_string(value),
        _ => fallback.to_string(),
    }
}

/// `JSON.stringify(number)`: integral values omit the trailing `.0`.
fn js_number_to_string(number: f64) -> String {
    if number.fract() == 0.0 && number.is_finite() && number.abs() < 9_007_199_254_740_992.0 {
        format!("{}", number as i64)
    } else {
        format!("{number}")
    }
}

/// `JSON.stringify(value)` for the pricing-rule values we persist.
pub(crate) fn js_json_stringify(value: &Value) -> String {
    match value {
        Value::Number(number) => number
            .as_f64()
            .map(js_number_to_string)
            .unwrap_or_else(|| value.to_string()),
        other => other.to_string(),
    }
}

/// `tags[..] || (wholesaleCost > 40 ? 'HOT' : 'NEW')` from the storefront map.
fn storefront_tag(item: &Value, wholesale_cost: Option<f64>) -> String {
    if let Some(tag) = field(item, "tag") {
        return tag.to_string();
    }

    match wholesale_cost {
        Some(cost) if cost != 0.0 && cost > 40.0 => "HOT".to_string(),
        _ => "NEW".to_string(),
    }
}

/// One item of `catalogService.getStorefrontProducts`'s response.
pub(crate) fn storefront_product_json(item: &Value) -> Value {
    let wholesale_cost = field_f64(item, "wholesaleCost");
    let rating = field_f64(item, "rating").filter(|value| *value != 0.0);
    let tag = storefront_tag(item, wholesale_cost);

    let mut product = Map::new();
    product.insert("id".into(), item.get("id").cloned().unwrap_or(Value::Null));
    product.insert(
        "sku".into(),
        item.get("sku").cloned().unwrap_or(Value::Null),
    );
    product.insert(
        "title".into(),
        item.get("title").cloned().unwrap_or(Value::Null),
    );
    product.insert(
        "price".into(),
        item.get("price").cloned().unwrap_or(Value::Null),
    );
    if let Some(price) = item.get("originalPrice") {
        product.insert("originalPrice".into(), price.clone());
    }
    product.insert(
        "image".into(),
        item.get("image")
            .cloned()
            .unwrap_or_else(|| Value::String(FALLBACK_IMAGE.to_string())),
    );
    product.insert("tag".into(), Value::String(tag));
    product.insert(
        "category".into(),
        Value::String(field(item, "category").unwrap_or("General").to_string()),
    );
    product.insert(
        "brand".into(),
        Value::String(field(item, "brand").unwrap_or(DEFAULT_BRAND).to_string()),
    );
    product.insert("rating".into(), json!(rating.unwrap_or(DEFAULT_RATING)));
    if let Some(cost) = wholesale_cost {
        product.insert("wholesaleCost".into(), json!(cost));
    }
    product.insert("inStock".into(), Value::Bool(true));

    Value::Object(product)
}

fn sort_products(products: &mut [Value], sort_by: &str) {
    let number =
        |product: &Value, key: &str| product.get(key).and_then(Value::as_f64).unwrap_or_default();

    match sort_by {
        "price-asc" => products.sort_by(|a, b| {
            number(a, "price")
                .partial_cmp(&number(b, "price"))
                .unwrap_or(std::cmp::Ordering::Equal)
        }),
        "price-desc" => products.sort_by(|a, b| {
            number(b, "price")
                .partial_cmp(&number(a, "price"))
                .unwrap_or(std::cmp::Ordering::Equal)
        }),
        "newest" => {
            let is_new = |product: &Value| {
                matches!(product.get("tag").and_then(Value::as_str), Some("NEW")) as i32
            };
            products.sort_by_key(|product| std::cmp::Reverse(is_new(product)));
        }
        // `featured` and any unknown value fall through to the rating sort.
        _ => products.sort_by(|a, b| {
            number(b, "rating")
                .partial_cmp(&number(a, "rating"))
                .unwrap_or(std::cmp::Ordering::Equal)
        }),
    }
}

/// `catalogService.getStorefrontProducts`. Never fails: CJ and DB problems
/// degrade to the same empty/partial payloads as the Node implementation.
pub async fn get_storefront_products(
    cj: &CjProductService<'_>,
    pool: Option<&PgPool>,
    options: StorefrontFilterOptions,
) -> Value {
    let page = options.page.max(1);
    let limit = options.limit.max(1);

    let category = options
        .category
        .as_deref()
        .filter(|value| !value.eq_ignore_ascii_case("all categories"));

    let mut params = Map::new();
    if let Some(search) = options.search.as_deref().filter(|value| !value.is_empty()) {
        params.insert("keyWord".into(), json!(search));
    }
    if let Some(category) = category {
        params.insert("categoryId".into(), json!(category));
    }
    params.insert("pageNum".into(), json!(page));
    params.insert("pageSize".into(), json!(limit));
    if let Some(min_price) = options.min_price {
        params.insert("minPrice".into(), json!(min_price));
    }
    if let Some(max_price) = options.max_price {
        params.insert("maxPrice".into(), json!(max_price));
    }

    let cj_result = cj.list_products(&Value::Object(params)).await;
    let raw_items = cj_result
        .get("items")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();

    let mut products: Vec<Value> = raw_items.iter().map(storefront_product_json).collect();

    // Overlay customised SKU mappings from the local database. Node swallows
    // DB errors here and keeps the live CJ products.
    if let Some(pool) = pool {
        match MappingService::all_mappings(pool).await {
            Ok(rows) if !rows.is_empty() => {
                // Node filters `where: { isActive: true }` for the storefront.
                let by_sku: HashMap<&str, &SkuMappingRow> = rows
                    .iter()
                    .filter(|row| row.is_active)
                    .map(|row| (row.store_sku.as_str(), row))
                    .collect();

                for product in &mut products {
                    let sku = product
                        .get("sku")
                        .and_then(Value::as_str)
                        .unwrap_or_default()
                        .to_string();
                    let prefixed = format!("CJ-{sku}");
                    let Some(mapping) = by_sku
                        .get(sku.as_str())
                        .copied()
                        .or_else(|| by_sku.get(prefixed.as_str()).copied())
                    else {
                        continue;
                    };

                    let title = if mapping.product_name.is_empty() {
                        product.get("title").cloned().unwrap_or(Value::Null)
                    } else {
                        Value::String(mapping.product_name.clone())
                    };
                    let price = if mapping.calculated_selling_price != 0.0 {
                        json!(mapping.calculated_selling_price)
                    } else {
                        product.get("price").cloned().unwrap_or(Value::Null)
                    };

                    if let Value::Object(map) = product {
                        map.insert("title".into(), title);
                        map.insert("price".into(), price);
                    }
                }
            }
            Ok(_) => {}
            Err(error) => {
                tracing::warn!(error = %error, "Failed to load SKU mappings; keeping live CJ products");
            }
        }
    }

    if let Some(tag) = options.tag.as_deref().filter(|value| !value.is_empty()) {
        let query_tag = tag.to_lowercase();
        products.retain(|product| {
            product
                .get("tag")
                .and_then(Value::as_str)
                .map(|value| value.to_lowercase().contains(&query_tag))
                .unwrap_or(false)
        });
    }

    sort_products(&mut products, &options.sort_by);

    let cj_total = cj_result.get("total").and_then(Value::as_i64).unwrap_or(0);
    let total = if cj_total != 0 {
        cj_total
    } else {
        products.len() as i64
    };
    let total_pages = if limit > 0 {
        (total as f64 / limit as f64).ceil() as i64
    } else {
        0
    };

    json!({
        "items": products,
        "total": total,
        "page": page,
        "limit": limit,
        "totalPages": if total_pages == 0 { 1 } else { total_pages },
    })
}

/// Builds the `GET /products/:id` payload. `None` means "not found" (CJ has no
/// detail, or pricing rejected the detail's cost like the Node try/catch).
pub(crate) fn storefront_product_detail(
    detail: &Value,
    pricing: &PricingService,
    fallback_pid: &str,
) -> Option<Value> {
    let sell_price = field_f64(detail, "sellPrice").unwrap_or(0.0);
    let calculation = pricing
        .calculate_selling_price(PricingCalculationInput {
            base_cost: sell_price,
            shipping_cost: 3.5,
            multiplier: None,
            buffer: None,
            charm_pricing: None,
        })
        .ok()?;

    let selling_price = calculation.selling_price;
    let pid = field(detail, "pid").unwrap_or(fallback_pid);
    let product_sku = field(detail, "productSku");
    let sku = product_sku.unwrap_or(pid);
    let title = field(detail, "productNameEn")
        .or_else(|| field(detail, "productName"))
        .unwrap_or("CJ Dropship Product");

    let mut product = Map::new();
    product.insert("id".into(), json!(pid));
    product.insert("sku".into(), json!(sku));
    product.insert("title".into(), json!(title));
    product.insert("price".into(), json!(selling_price));
    product.insert(
        "originalPrice".into(),
        json!(js_round_cents(selling_price * 1.5)),
    );
    product.insert(
        "image".into(),
        json!(field(detail, "productImage").unwrap_or("")),
    );
    product.insert(
        "category".into(),
        json!(field(detail, "categoryName").unwrap_or("General")),
    );
    product.insert("brand".into(), json!(DEFAULT_BRAND));
    product.insert("rating".into(), json!(DEFAULT_RATING));
    if let Some(description) = field(detail, "description") {
        product.insert("description".into(), json!(description));
    }
    product.insert("inStock".into(), Value::Bool(true));
    product.insert("wholesaleCost".into(), json!(sell_price));

    Some(Value::Object(product))
}

/// `catalogService.getStorefrontMeta`.
pub async fn get_storefront_meta(cj: &CjProductService<'_>) -> Value {
    let cats = cj.get_categories().await;

    let mut categories = Vec::with_capacity(cats.len() + 1);
    categories.push(json!({ "name": "All Categories", "count": 4000, "id": "" }));
    for cat in &cats {
        let children = cat
            .get("children")
            .and_then(Value::as_array)
            .map(|children| children.len() as i64)
            .unwrap_or(0);
        categories.push(json!({
            "name": cat.get("categoryName").cloned().unwrap_or(json!("Category")),
            "count": children + 120,
            "id": cat.get("categoryId").cloned().unwrap_or(json!("")),
        }));
    }

    json!({
        "categories": categories,
        "brands": [
            { "name": "All Brands", "count": 6000 },
            { "name": "CJ Factory Wholesale", "count": 4200 },
            { "name": "Global Direct Hub", "count": 1800 },
        ],
        "totalProducts": 6000,
    })
}

/// One row of `mappingService.listMappings`'s synthesized CJ entries.
pub(crate) fn synthesized_mapping_json(
    cj_item: &Value,
    store_sku: &str,
    markup_multiplier: f64,
    shipping_buffer: f64,
    timestamp: &str,
) -> Value {
    let cj_id = field(cj_item, "id").unwrap_or_default();
    let cj_sku = field(cj_item, "sku");
    let primary_cost = field_f64(cj_item, "wholesaleCost")
        .filter(|cost| *cost != 0.0)
        .unwrap_or(10.0);
    let selling_price = field_f64(cj_item, "price")
        .filter(|price| *price != 0.0)
        .unwrap_or(28.5);

    json!({
        "id": cj_id,
        "storeSku": store_sku,
        "productName": cj_item.get("title").cloned().unwrap_or(json!("")),
        "productImage": cj_item.get("image").cloned().unwrap_or(json!(FALLBACK_IMAGE)),
        "primarySupplier": "CJ",
        "primarySupplierSku": cj_sku.unwrap_or(cj_id),
        "primarySupplierPid": cj_id,
        "primarySupplierVid": null,
        "primaryCostPrice": primary_cost,
        "primaryShippingCost": 3.5,
        "backupSupplier": null,
        "backupSupplierSku": null,
        "backupSupplierPid": null,
        "backupSupplierVid": null,
        "backupCostPrice": null,
        "backupShippingCost": 0,
        "markupMultiplier": markup_multiplier,
        "shippingBufferUsd": shipping_buffer,
        "calculatedSellingPrice": selling_price,
        "isActive": true,
        "createdAt": timestamp,
        "updatedAt": timestamp,
    })
}

/// `mappingService.listMappings`: live CJ page overlaid with DB mappings.
pub async fn list_mappings(
    pool: &PgPool,
    cj: &CjProductService<'_>,
    pricing: &PricingService,
    page: i64,
    limit: i64,
) -> Result<Value, ApiError> {
    let page = page.max(1);
    let limit = limit.max(1);

    let cj_result = cj
        .list_products(&json!({ "page": page, "size": limit }))
        .await;
    let cj_items = cj_result
        .get("items")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();

    let db_mappings = MappingService::all_mappings(pool).await?;
    let by_sku: HashMap<&str, &SkuMappingRow> = db_mappings
        .iter()
        .map(|row| (row.store_sku.as_str(), row))
        .collect();
    let by_pid: HashMap<&str, &SkuMappingRow> = db_mappings
        .iter()
        .filter_map(|row| row.primary_supplier_pid.as_deref().map(|pid| (pid, row)))
        .collect();

    let rules = pricing.global_rules();
    let timestamp = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);

    let mut items = Vec::with_capacity(cj_items.len());
    for cj_item in &cj_items {
        let cj_id = field(cj_item, "id").unwrap_or_default();
        let cj_sku = field(cj_item, "sku");
        let store_sku = match cj_sku {
            Some(sku) => sku.to_string(),
            None => format!("CJ-{}", last_chars(cj_id, 8)),
        };

        let existing = by_sku
            .get(store_sku.as_str())
            .copied()
            .or_else(|| by_pid.get(cj_id).copied());

        if let Some(mapping) = existing {
            let mut value = mapping.to_json();
            if let Value::Object(map) = &mut value {
                if let Some(image) = cj_item.get("image") {
                    map.insert("productImage".into(), image.clone());
                }
            }
            items.push(value);
        } else {
            items.push(synthesized_mapping_json(
                cj_item,
                &store_sku,
                rules.global_multiplier,
                rules.shipping_buffer,
                &timestamp,
            ));
        }
    }

    let cj_total = cj_result.get("total").and_then(Value::as_i64).unwrap_or(0);
    let total = if cj_total != 0 {
        cj_total
    } else {
        items.len() as i64
    };

    let computed_pages = if limit > 0 {
        (total as f64 / limit as f64).ceil() as i64
    } else {
        0
    };
    let cj_pages = cj_result
        .get("totalPages")
        .and_then(Value::as_i64)
        .unwrap_or(0);
    let total_pages = if cj_pages != 0 {
        cj_pages
    } else if computed_pages != 0 {
        computed_pages
    } else {
        1
    };

    Ok(json!({
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
        "totalPages": total_pages,
    }))
}

// ---------------------------------------------------------------------------
// Pricing rules (`GET/POST /api/catalog/pricing-rules`)
// ---------------------------------------------------------------------------

pub const PRICING_RULE_KEYS: [&str; 13] = [
    "pricing.globalMultiplier",
    "pricing.shippingBuffer",
    "pricing.charmPricingEnabled",
    "pricing.charmCents",
    "pricing.minMarginPercent",
    "orders.holdDurationMinutes",
    "orders.autoDispatchEnabled",
    "orders.maxAutoFulfillAmount",
    "billing.lowBalanceThreshold",
    "system.currencySymbol",
    "cj.apiKey",
    "cj.email",
    "zendrop.apiKey",
];

/// Parses `AppSetting` rows the way the controller does: `JSON.parse` on a
/// hit, the raw string on a miss.
pub(crate) fn parse_settings(rows: &[(String, String)]) -> HashMap<String, Value> {
    let mut settings = HashMap::with_capacity(rows.len());
    for (key, raw) in rows {
        let value =
            serde_json::from_str::<Value>(raw).unwrap_or_else(|_| Value::String(raw.clone()));
        settings.insert(key.clone(), value);
    }
    settings
}

/// `GET /pricing-rules` payload. Mirrors the controller, including the fact
/// that it echoes the configured CJ/Zendrop credentials back to the caller.
pub fn pricing_rules_response(settings: &HashMap<String, Value>, config: &AppConfig) -> Value {
    let number = |key: &str, fallback: f64| js_number_or(settings.get(key), fallback);
    let boolean = |key: &str, fallback: bool| match settings.get(key) {
        Some(value) => js_boolean(Some(value)),
        None => fallback,
    };
    let text = |key: &str, fallback: &str| js_string_or(settings.get(key), fallback);

    json!({
        "globalMultiplier": number("pricing.globalMultiplier", 2.5),
        "shippingBuffer": number("pricing.shippingBuffer", 3.0),
        "charmPricingEnabled": boolean("pricing.charmPricingEnabled", true),
        "charmCents": number("pricing.charmCents", 0.99),
        "minMarginPercent": number("pricing.minMarginPercent", 40.0),
        "holdDurationMinutes": number("orders.holdDurationMinutes", 30.0),
        "autoDispatchEnabled": boolean("orders.autoDispatchEnabled", true),
        "maxAutoFulfillAmount": number("orders.maxAutoFulfillAmount", 300.0),
        "lowBalanceThreshold": number("billing.lowBalanceThreshold", 100.0),
        "currencySymbol": text("system.currencySymbol", "$"),
        "cjApiKey": text("cj.apiKey", &config.cj_api_key),
        "cjEmail": text(
            "cj.email",
            config.cj_api_email.as_deref().unwrap_or("partner@example.com"),
        ),
        "zendropKey": text(
            "zendrop.apiKey",
            config.zendrop_api_key.as_deref().unwrap_or(""),
        ),
    })
}

/// Upserts one `AppSetting` row, matching `prisma.appSetting.upsert`.
pub async fn upsert_setting(
    transaction: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    key: &str,
    value: &Value,
) -> Result<(), ApiError> {
    sqlx::query(
        r#"INSERT INTO "AppSetting" (key, value, "updatedAt")
           VALUES ($1, $2, NOW())
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, "updatedAt" = NOW()"#,
    )
    .bind(key)
    .bind(js_json_stringify(value))
    .execute(&mut **transaction)
    .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::modules::products::pricing::PricingService;
    use serde_json::json;

    #[test]
    fn number_coercion_matches_javascript() {
        assert_eq!(js_number_or(Some(&json!(2.5)), 9.0), 2.5);
        assert_eq!(js_number_or(Some(&json!(0)), 9.0), 9.0);
        assert_eq!(js_number_or(Some(&json!("3.5")), 9.0), 3.5);
        assert_eq!(js_number_or(Some(&json!("")), 9.0), 9.0);
        assert_eq!(js_number_or(Some(&json!("abc")), 9.0), 9.0);
        assert_eq!(js_number_or(Some(&json!(null)), 9.0), 9.0);
        assert_eq!(js_number_or(Some(&json!(true)), 9.0), 1.0);
        assert_eq!(js_number_or(None, 9.0), 9.0);
    }

    #[test]
    fn boolean_coercion_matches_javascript() {
        assert!(js_boolean(Some(&json!(true))));
        assert!(!js_boolean(Some(&json!(false))));
        assert!(!js_boolean(Some(&json!(0))));
        assert!(js_boolean(Some(&json!(1))));
        assert!(!js_boolean(Some(&json!(""))));
        assert!(js_boolean(Some(&json!("no"))));
        assert!(js_boolean(Some(&json!([]))));
        assert!(!js_boolean(None));
    }

    #[test]
    fn stringify_keeps_integers_bare() {
        assert_eq!(js_json_stringify(&json!(300.0)), "300");
        assert_eq!(js_json_stringify(&json!(2.5)), "2.5");
        assert_eq!(js_json_stringify(&json!(true)), "true");
        assert_eq!(js_json_stringify(&json!("USD")), "\"USD\"");
    }

    #[test]
    fn storefront_tag_falls_back_to_hot_or_new() {
        let hot = json!({ "tag": null, "wholesaleCost": 41.0 });
        let cold = json!({ "wholesaleCost": 12.0 });
        let explicit = json!({ "tag": "Trending", "wholesaleCost": 99.0 });
        assert_eq!(storefront_tag(&hot, Some(41.0)), "HOT");
        assert_eq!(storefront_tag(&cold, Some(12.0)), "NEW");
        assert_eq!(storefront_tag(&explicit, Some(99.0)), "Trending");
    }

    #[test]
    fn storefront_product_shape_matches_node() {
        let item = json!({
            "id": "1",
            "sku": "SKU-1",
            "title": "Lamp",
            "price": 33.99,
            "originalPrice": 54.38,
            "image": "img",
            "tag": null,
            "category": "",
            "brand": "",
            "rating": 0,
            "wholesaleCost": 12.0,
        });
        let product = storefront_product_json(&item);
        assert_eq!(product["tag"], json!("NEW"));
        assert_eq!(product["category"], json!("General"));
        assert_eq!(product["brand"], json!("CJ Factory Wholesale"));
        assert_eq!(product["rating"], json!(4.8));
        assert_eq!(product["inStock"], json!(true));
        assert_eq!(product["price"], json!(33.99));
    }

    #[test]
    fn detail_price_uses_sell_price_plus_three_fifty() {
        let pricing = PricingService::new();
        let detail = json!({
            "pid": "p1",
            "productName": "Name",
            "productNameEn": "",
            "productSku": "",
            "productImage": "img",
            "categoryName": "",
            "sellPrice": 10.0,
            "description": "",
        });
        let product = storefront_product_detail(&detail, &pricing, "fallback").unwrap();

        // (10 + 3.5) * 2.5 + 3 = 36.75 -> charm -> 36.99
        assert_eq!(product["price"], json!(36.99));
        // round(36.99 * 1.5 * 100) / 100 = 55.49
        assert_eq!(product["originalPrice"], json!(55.49));
        assert_eq!(product["sku"], json!("p1"));
        assert_eq!(product["category"], json!("General"));
        assert!(product.get("description").is_none());
    }

    #[test]
    fn synthesized_mapping_uses_fallbacks() {
        let item = json!({
            "id": "170000000012345678",
            "sku": "",
            "title": "Thing",
            "image": "img",
            "wholesaleCost": 0,
            "price": 0,
        });
        let store_sku = format!("CJ-{}", last_chars("170000000012345678", 8));
        assert_eq!(store_sku, "CJ-12345678");

        let mapping = synthesized_mapping_json(&item, &store_sku, 2.5, 3.0, "ts");
        assert_eq!(mapping["storeSku"], json!("CJ-12345678"));
        assert_eq!(mapping["primarySupplierSku"], json!("170000000012345678"));
        assert_eq!(mapping["primaryCostPrice"], json!(10.0));
        assert_eq!(mapping["calculatedSellingPrice"], json!(28.5));
        assert_eq!(mapping["backupSupplier"], Value::Null);
        assert_eq!(mapping["primaryShippingCost"], json!(3.5));
    }

    #[test]
    fn pricing_rules_defaults_match_node() {
        let config = test_config();
        let settings = HashMap::new();
        let response = pricing_rules_response(&settings, &config);

        assert_eq!(response["globalMultiplier"], json!(2.5));
        assert_eq!(response["shippingBuffer"], json!(3.0));
        assert_eq!(response["charmPricingEnabled"], json!(true));
        assert_eq!(response["charmCents"], json!(0.99));
        assert_eq!(response["minMarginPercent"], json!(40.0));
        assert_eq!(response["holdDurationMinutes"], json!(30.0));
        assert_eq!(response["autoDispatchEnabled"], json!(true));
        assert_eq!(response["maxAutoFulfillAmount"], json!(300.0));
        assert_eq!(response["lowBalanceThreshold"], json!(100.0));
        assert_eq!(response["currencySymbol"], json!("$"));
        assert_eq!(response["cjApiKey"], json!(""));
        assert_eq!(response["cjEmail"], json!("partner@example.com"));
        assert_eq!(response["zendropKey"], json!(""));
    }

    #[test]
    fn pricing_rules_reads_stored_values_like_node() {
        let config = test_config();
        let rows = vec![
            ("pricing.globalMultiplier".to_string(), "3".to_string()),
            (
                "pricing.charmPricingEnabled".to_string(),
                "false".to_string(),
            ),
            ("system.currencySymbol".to_string(), "\"EUR\"".to_string()),
            ("cj.apiKey".to_string(), "key-123".to_string()),
            ("pricing.shippingBuffer".to_string(), "not-json".to_string()),
        ];
        let settings = parse_settings(&rows);
        let response = pricing_rules_response(&settings, &config);

        assert_eq!(response["globalMultiplier"], json!(3.0));
        assert_eq!(response["charmPricingEnabled"], json!(false));
        assert_eq!(response["currencySymbol"], json!("EUR"));
        assert_eq!(response["cjApiKey"], json!("key-123"));
        // A raw, unparsable value falls back to the default like `Number('not-json')`.
        assert_eq!(response["shippingBuffer"], json!(3.0));
    }

    fn test_config() -> AppConfig {
        AppConfig {
            host: "0.0.0.0".into(),
            port: 4000,
            env: crate::config::NodeEnv::Test,
            app_url: "http://localhost:4000".into(),
            database_url: String::new(),
            direct_url: None,
            jwt_secret: "test-secret".into(),
            jwt_expires_in: "7d".into(),
            cj_api_email: None,
            cj_api_key: String::new(),
            cj_base_url: "https://example.invalid".into(),
            zendrop_api_key: None,
            zendrop_base_url: "https://example.invalid".into(),
            google_client_id: String::new(),
            google_client_secret: String::new(),
            hold_buffer_hours: 6.0,
            default_markup_multiplier: 2.5,
            default_shipping_buffer_usd: 3.0,
            otp: crate::config::OtpConfig {
                issuer: "test".into(),
                length: 6,
                step_seconds: 30,
                window_steps: 1,
                session_ttl_minutes: 5,
                require_otp: true,
            },
            rate_limit: crate::config::RateLimitConfig {
                api_window_sec: 900,
                api_max: 600,
                login_window_sec: 900,
                login_max: 8,
                otp_window_sec: 900,
                otp_max: 6,
            },
            memory: crate::config::MemoryConfig {
                root: ".".into(),
                db_path: ".".into(),
                admin_token: None,
                max_body_bytes: 1024,
            },
        }
    }
}
