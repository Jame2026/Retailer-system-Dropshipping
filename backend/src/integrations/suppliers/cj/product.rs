//! Port of `server/integrations/cj/cj.product.ts` and
//! `cj.product.utils.ts`.
//!
//! Caches mirror the Node TTLs: product list 5 minutes, detail 30 minutes,
//! categories and warehouses 1 hour. Sandbox responses come from
//! `sandbox::mock_response` through `CjClient::request`.

use std::time::Duration;

use serde_json::{json, Map, Value};

use crate::modules::products::pricing::{PricingCalculationInput, PricingService};

use super::category_mapper::{
    default_categories, format_category_breadcrumb, register_category_tree, resolve_category_id,
};
use super::client::CjClient;

const LIST_TTL: Duration = Duration::from_secs(300);
const DETAIL_TTL: Duration = Duration::from_secs(1_800);
const CATEGORY_TTL: Duration = Duration::from_secs(3_600);
const WAREHOUSE_TTL: Duration = Duration::from_secs(3_600);

const US_GOOGLE_TRENDING_KEYWORDS: &[&str] = &[
    "watch",
    "wireless",
    "bluetooth",
    "led",
    "lamp",
    "bag",
    "phone",
    "holder",
    "charger",
    "beauty",
    "massage",
    "sunglasses",
    "ring",
    "hoodie",
    "portable",
    "kitchen",
    "cleaner",
    "smart",
    "organizer",
    "earbuds",
    "mini",
    "strap",
    "bracelet",
    "speaker",
    "tumbler",
    "fitness",
    "wallet",
    "necklace",
];

const FALLBACK_IMAGE: &str =
    "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80";

pub struct CjProductService<'a> {
    client: &'a CjClient,
    pricing: &'a PricingService,
}

impl<'a> CjProductService<'a> {
    pub fn new(client: &'a CjClient, pricing: &'a PricingService) -> Self {
        Self { client, pricing }
    }

    /// Live category tree, falling back to the static list on any failure.
    pub async fn get_categories(&self) -> Vec<Value> {
        let client = self.client;

        client
            .cache
            .fetch_or_dedupe("cj_categories", CATEGORY_TTL, || async move {
                tracing::info!("Fetching live product categories from CJ Dropshipping API");
                let response = client
                    .request("/product/getCategory", reqwest::Method::GET, None, None)
                    .await?;

                let data = response.get("data").and_then(Value::as_array);
                if let Some(categories) = data.filter(|list| !list.is_empty()) {
                    register_category_tree(categories);
                    return Ok::<Vec<Value>, crate::error::ApiError>(categories
                        .iter()
                        .map(|cat| {
                            let parent_id = cat
                                .get("categoryFirstId")
                                .or_else(|| cat.get("categoryId"))
                                .map(|value| value_to_string(value))
                                .or_else(|| cat.get("id").map(value_to_string))
                                .unwrap_or_default();
                            let parent_name = cat
                                .get("categoryFirstName")
                                .or_else(|| cat.get("categoryName"))
                                .map(|value| value_to_string(value))
                                .unwrap_or_else(|| "Category".to_string());

                            let children: Vec<Value> = cat
                                .get("categoryFirstList")
                                .or_else(|| cat.get("children"))
                                .and_then(Value::as_array)
                                .map(|list| {
                                    list.iter()
                                        .map(|sub| {
                                            json!({
                                                "categoryId": sub.get("categorySecondId")
                                                    .or_else(|| sub.get("categoryId"))
                                                    .map(value_to_string)
                                                    .or_else(|| sub.get("id").map(value_to_string))
                                                    .unwrap_or_default(),
                                                "categoryName": sub.get("categorySecondName")
                                                    .or_else(|| sub.get("categoryName"))
                                                    .map(value_to_string)
                                                    .unwrap_or_else(|| "Subcategory".to_string()),
                                                "categoryLevel": 2,
                                                "parentId": parent_id,
                                            })
                                        })
                                        .collect()
                                })
                                .unwrap_or_default();

                            json!({
                                "categoryId": parent_id,
                                "categoryName": parent_name,
                                "categoryLevel": 1,
                                "children": children,
                            })
                        })
                        .collect());
                }

                Ok(default_categories())
            })
            .await
            .unwrap_or_else(|error| {
                tracing::error!(error = %error, "Failed to fetch live CJ categories, using defaults");
                default_categories()
            })
    }

    /// `GET /api/catalog/products` backing data.
    pub async fn list_products(&self, params: &Value) -> Value {
        let page = int_param(params, &["page", "pageNum"]).unwrap_or(1).max(1) as i64;
        let size = int_param(params, &["size", "pageSize"])
            .unwrap_or(20)
            .clamp(1, 100) as i64;
        let keyword = string_param(params, &["keyWord", "keyword"])
            .unwrap_or_default()
            .trim()
            .to_string();
        let category_id = resolve_category_id(
            string_param(params, &["categoryId"])
                .as_deref()
                .map(str::trim)
                .filter(|value| !value.is_empty()),
        );
        let country_code = string_param(params, &["countryCode"])
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty());
        let min_price = number_param(params, "minPrice");
        let max_price = number_param(params, "maxPrice");

        let cache_key = format!(
            "cj_list_{}_{}_{}_{}_{}_{}_{}",
            page,
            size,
            keyword,
            category_id.as_deref().unwrap_or("all"),
            min_price.unwrap_or(0.0),
            max_price.unwrap_or(0.0),
            country_code.as_deref().unwrap_or("all")
        );

        let pricing = self.pricing;
        let client = self.client;

        client
            .cache
            .fetch_or_dedupe(&cache_key, LIST_TTL, move || async move {
                tracing::info!(
                    page,
                    size,
                    keyword,
                    ?category_id,
                    ?country_code,
                    "Fetching CJ product list"
                );

                let mut query = Map::new();
                query.insert("pageNum".into(), json!(page));
                query.insert("pageSize".into(), json!(size));
                if let Some(country) = &country_code {
                    query.insert("countryCode".into(), json!(country));
                }
                if !keyword.is_empty() {
                    query.insert("productNameEn".into(), json!(keyword));
                }
                if let Some(category) = &category_id {
                    query.insert("categoryId".into(), json!(category));
                }
                if let Some(min) = min_price {
                    query.insert("minPrice".into(), json!(min));
                }
                if let Some(max) = max_price {
                    query.insert("maxPrice".into(), json!(max));
                }

                let mut response = client
                    .request(
                        "/product/list",
                        reqwest::Method::GET,
                        None,
                        Some(&Value::Object(query)),
                    )
                    .await?;

                let has_list = response
                    .pointer("/data/list")
                    .and_then(Value::as_array)
                    .map(|list| !list.is_empty())
                    .unwrap_or(false);
                let has_content = response
                    .pointer("/data/content")
                    .and_then(Value::as_array)
                    .map(|list| !list.is_empty())
                    .unwrap_or(false);

                if !has_list && !has_content {
                    let mut v2 = Map::new();
                    v2.insert("page".into(), json!(page));
                    v2.insert("size".into(), json!(size));
                    if let Some(country) = &country_code {
                        v2.insert("countryCode".into(), json!(country));
                    }
                    if !keyword.is_empty() {
                        v2.insert("keyWord".into(), json!(keyword));
                    }
                    if let Some(category) = &category_id {
                        v2.insert("categoryId".into(), json!(category));
                    }

                    let v2_response = client
                        .request(
                            "/product/listV2",
                            reqwest::Method::GET,
                            None,
                            Some(&Value::Object(v2)),
                        )
                        .await;

                    if let Ok(v2_response) = v2_response {
                        if v2_response.pointer("/data/content").is_some()
                            || v2_response.pointer("/data/list").is_some()
                        {
                            response = v2_response;
                        }
                    }
                }

                Ok::<Value, crate::error::ApiError>(build_list_payload(
                    response.get("data").unwrap_or(&Value::Null),
                    page,
                    size,
                    category_id.as_deref(),
                    pricing,
                ))
            })
            .await
            .unwrap_or_else(|error| {
                tracing::error!(error = %error, "Failed to fetch CJ product list");
                json!({ "items": [], "total": 0, "page": 1, "limit": size, "totalPages": 1 })
            })
    }

    pub async fn get_global_warehouses(&self) -> Vec<Value> {
        let client = self.client;

        client
            .cache
            .fetch_or_dedupe("cj_warehouses", WAREHOUSE_TTL, || async move {
                let response = client
                    .request(
                        "/product/globalWarehouseList",
                        reqwest::Method::GET,
                        None,
                        None,
                    )
                    .await?;

                let data = response.get("data").and_then(Value::as_array);
                Ok::<Vec<Value>, crate::error::ApiError>(
                    data.map(|warehouses| {
                        warehouses
                            .iter()
                            .map(|warehouse| {
                                let area_id = warehouse
                                    .get("areaId")
                                    .or_else(|| warehouse.get("warehouseId"))
                                    .map(value_to_string)
                                    .unwrap_or_default();
                                let name = warehouse
                                    .get("en")
                                    .or_else(|| warehouse.get("nameEn"))
                                    .map(value_to_string)
                                    .unwrap_or_else(|| {
                                        warehouse
                                            .get("countryCode")
                                            .map(value_to_string)
                                            .unwrap_or_default()
                                    });
                                let country = warehouse
                                    .get("countryCode")
                                    .map(value_to_string)
                                    .unwrap_or_else(|| "US".to_string());

                                json!({
                                    "warehouseId": format!("wh-{area_id}"),
                                    "warehouseName": format!("{name} Warehouse"),
                                    "countryCode": country,
                                    "shippingDays": if country == "US" { "3-5" } else { "5-10" },
                                })
                            })
                            .collect()
                    })
                    .unwrap_or_default(),
                )
            })
            .await
            .unwrap_or_else(|error| {
                tracing::error!(error = %error, "Failed to fetch CJ global warehouses");
                Vec::new()
            })
    }

    /// `GET /api/catalog/products/:id` and shipping VID resolution.
    pub async fn get_product_detail(&self, pid: &str) -> Option<Value> {
        let cache_key = format!("cj_detail_{pid}");
        let client = self.client;

        client
            .cache
            .fetch_or_dedupe(&cache_key, DETAIL_TTL, || async move {
                tracing::info!(pid, "Querying CJ product detail");
                let params = json!({ "pid": pid });
                let response = client
                    .request("/product/query", reqwest::Method::GET, None, Some(&params))
                    .await?;

                Ok::<Option<Value>, crate::error::ApiError>(
                    response
                        .get("data")
                        .filter(|data| !data.is_null())
                        .map(|data| transform_detail(data, pid)),
                )
            })
            .await
            .ok()
            .flatten()
    }
}

fn build_list_payload(
    data: &Value,
    requested_page: i64,
    size: i64,
    query_category_id: Option<&str>,
    pricing: &PricingService,
) -> Value {
    if data.is_null() {
        return json!({
            "items": [],
            "total": 0,
            "page": requested_page,
            "limit": size,
            "totalPages": 1,
        });
    }

    let mut total_count = data
        .get("total")
        .or_else(|| data.get("totalRecords"))
        .and_then(Value::as_i64)
        .unwrap_or(0);
    let current_page = data
        .get("pageNum")
        .or_else(|| data.get("pageNumber"))
        .and_then(Value::as_i64)
        .unwrap_or(requested_page);
    let returned_size = data.get("pageSize").and_then(Value::as_i64).unwrap_or(size);

    let mut raw_items: Vec<Value> = Vec::new();

    if let Some(list) = data.get("list").and_then(Value::as_array) {
        if !list.is_empty() {
            raw_items = list.clone();
        }
    }

    if raw_items.is_empty() {
        if let Some(content) = data.get("content").and_then(Value::as_array) {
            if let Some(first) = content.first() {
                if let Some(product_list) = first.get("productList").and_then(Value::as_array) {
                    raw_items = product_list.clone();
                    if total_count == 0 {
                        total_count = first
                            .get("total")
                            .and_then(Value::as_i64)
                            .unwrap_or(raw_items.len() as i64);
                    }
                } else if let Some(inner) = first.get("content").and_then(Value::as_array) {
                    raw_items = inner.clone();
                    if total_count == 0 {
                        total_count = first
                            .get("total")
                            .and_then(Value::as_i64)
                            .unwrap_or(raw_items.len() as i64);
                    }
                } else if first.get("id").is_some()
                    || first.get("pid").is_some()
                    || first.get("sku").is_some()
                    || first.get("nameEn").is_some()
                {
                    raw_items = content.clone();
                }
            }
        }
    }

    if total_count == 0 && !raw_items.is_empty() {
        total_count = raw_items.len() as i64;
    }

    let total_pages = data
        .get("totalPages")
        .and_then(Value::as_i64)
        .unwrap_or_else(|| {
            if total_count > 0 && returned_size > 0 {
                (total_count as f64 / returned_size as f64).ceil() as i64
            } else {
                1
            }
        });

    let items: Vec<Value> = raw_items
        .iter()
        .map(|item| transform_list_item(item, query_category_id, pricing))
        .collect();

    json!({
        "items": items,
        "total": total_count,
        "page": current_page,
        "limit": size,
        "totalPages": total_pages.max(1),
    })
}

pub fn parse_price(price: Option<&Value>) -> f64 {
    match price {
        Some(Value::Number(number)) => number.as_f64().unwrap_or(10.0),
        Some(Value::String(text)) => {
            let mut digits = String::new();
            let mut started = false;
            for ch in text.chars() {
                if ch.is_ascii_digit() || ch == '.' {
                    digits.push(ch);
                    started = true;
                } else if started {
                    break;
                }
            }
            digits.parse::<f64>().unwrap_or(10.0)
        }
        _ => 10.0,
    }
}

fn clean_title(raw_name: Option<&str>, raw_name_en: Option<&str>) -> String {
    if let Some(name_en) = raw_name_en.map(str::trim).filter(|value| !value.is_empty()) {
        return name_en.to_string();
    }

    if let Some(raw) = raw_name {
        if raw.starts_with('[') && raw.ends_with(']') {
            if let Ok(Value::Array(values)) = serde_json::from_str::<Value>(raw) {
                if let Some(first) = values.first().and_then(Value::as_str) {
                    return first.to_string();
                }
            }
        }
        let trimmed = raw.trim();
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }

    "CJ Dropship Product".to_string()
}

fn transform_list_item(
    item: &Value,
    query_category_id: Option<&str>,
    pricing: &PricingService,
) -> Value {
    let wholesale_cost = parse_price(
        item.get("sellPrice")
            .or_else(|| item.get("price"))
            .or_else(|| item.get("nowPrice")),
    );

    let calculation = pricing
        .calculate_selling_price(PricingCalculationInput {
            base_cost: wholesale_cost,
            shipping_cost: 3.5,
            multiplier: None,
            buffer: None,
            charm_pricing: None,
        })
        .ok();

    let selling_price = calculation
        .map(|result| result.selling_price)
        .unwrap_or(wholesale_cost);

    let title = clean_title(
        item.get("productName").and_then(Value::as_str),
        item.get("nameEn")
            .or_else(|| item.get("productNameEn"))
            .and_then(Value::as_str),
    );
    let title_lower = title.to_lowercase();
    let matches_us_trending = US_GOOGLE_TRENDING_KEYWORDS
        .iter()
        .any(|keyword| title_lower.contains(keyword));

    let is_hot = item
        .get("isHot")
        .or_else(|| item.get("isTrending"))
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let is_new = item.get("isNew").and_then(Value::as_bool).unwrap_or(false);

    let tag = if is_hot {
        Some("Trending")
    } else if matches_us_trending {
        Some("Popular")
    } else if is_new {
        Some("NEW")
    } else {
        None
    };

    let raw_category = item
        .get("categoryName")
        .or_else(|| item.get("oneCategoryName"))
        .or_else(|| item.get("twoCategoryName"))
        .or_else(|| item.get("threeCategoryName"))
        .and_then(Value::as_str);

    let category = format_category_breadcrumb(
        raw_category,
        item.get("categoryId").and_then(Value::as_str),
        query_category_id,
    );

    let product_id = item
        .get("id")
        .or_else(|| item.get("pid"))
        .map(value_to_string)
        .unwrap_or_else(|| {
            let sku = item
                .get("sku")
                .or_else(|| item.get("productSku"))
                .map(value_to_string)
                .unwrap_or_default();
            format!("cj-{sku}")
        });

    let sku = item
        .get("sku")
        .or_else(|| item.get("productSku"))
        .map(value_to_string)
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| product_id.clone());

    json!({
        "id": product_id,
        "sku": sku,
        "title": title,
        "price": selling_price,
        "originalPrice": (selling_price * 1.6 * 100.0).round() / 100.0,
        "image": item.get("bigImage").or_else(|| item.get("productImage"))
            .and_then(Value::as_str)
            .unwrap_or(FALLBACK_IMAGE),
        "tag": tag,
        "isTrending": is_hot || matches_us_trending,
        "isPopular": matches_us_trending || is_hot,
        "category": category,
        "brand": "CJ Factory Wholesale",
        "rating": 4.8,
        "supplierPid": product_id,
        "wholesaleCost": wholesale_cost,
    })
}

fn transform_detail(data: &Value, fallback_pid: &str) -> Value {
    let raw_variants = data
        .get("variants")
        .or_else(|| data.get("stanProducts"))
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();

    let variants: Vec<Value> = raw_variants
        .iter()
        .map(|variant| {
            let pid = variant
                .get("pid")
                .or_else(|| data.get("pid"))
                .or_else(|| data.get("id"))
                .map(value_to_string)
                .unwrap_or_else(|| fallback_pid.to_string());

            let variant_name = variant
                .get("variantNameEn")
                .or_else(|| variant.get("nameen"))
                .or_else(|| variant.get("variantName"))
                .or_else(|| variant.get("name"))
                .or_else(|| variant.get("variantKey"))
                .map(value_to_string)
                .unwrap_or_else(|| "Standard".to_string());

            let variant_price = match variant.get("variantSellPrice") {
                Some(Value::Number(number)) => number.as_f64().unwrap_or(10.0),
                other => parse_price(other.or_else(|| variant.get("sellprice"))),
            };

            json!({
                "vid": variant.get("vid").or_else(|| variant.get("id"))
                    .map(value_to_string)
                    .unwrap_or_default(),
                "pid": pid,
                "variantSku": variant.get("variantSku").or_else(|| variant.get("sku"))
                    .map(value_to_string).unwrap_or_default(),
                "variantName": variant_name,
                "variantImage": variant.get("variantImage").or_else(|| variant.get("img"))
                    .or_else(|| data.get("bigImage")).or_else(|| data.get("bigimg"))
                    .map(value_to_string).unwrap_or_default(),
                "variantPrice": variant_price,
                "variantStandard": variant.get("variantStandard").or_else(|| variant.get("standard"))
                    .map(value_to_string).unwrap_or_default(),
                "variantWeight": variant.get("variantWeight").or_else(|| variant.get("weight"))
                    .and_then(|value| value.as_f64()),
                "inventory": variant.get("inventoryNum").or_else(|| variant.get("totalInventory"))
                    .or_else(|| variant.get("inventory")).and_then(Value::as_i64).unwrap_or(100),
            })
        })
        .collect();

    let image_set: Vec<String> = match data.get("productImageSet") {
        Some(Value::Array(items)) => items
            .iter()
            .filter_map(Value::as_str)
            .map(str::to_string)
            .collect(),
        _ => match data.get("img") {
            Some(Value::Array(items)) => items
                .iter()
                .filter_map(Value::as_str)
                .map(str::to_string)
                .collect(),
            Some(Value::String(items)) => items
                .split(',')
                .filter(|value| !value.is_empty())
                .map(str::to_string)
                .collect(),
            _ => Vec::new(),
        },
    };

    let category_name = format_category_breadcrumb(
        data.get("categoryName")
            .or_else(|| data.get("category"))
            .and_then(Value::as_str),
        data.get("categoryId")
            .or_else(|| data.get("categoryid"))
            .and_then(Value::as_str),
        None,
    );

    let product_name = {
        let raw_name = data
            .get("productName")
            .or_else(|| data.get("name"))
            .and_then(Value::as_str);
        let name_en = data
            .get("productNameEn")
            .or_else(|| data.get("nameen"))
            .and_then(Value::as_str);
        clean_title(raw_name, name_en)
    };

    json!({
        "pid": data.get("pid").or_else(|| data.get("id"))
            .map(value_to_string).unwrap_or_else(|| fallback_pid.to_string()),
        "productName": product_name.clone(),
        "productNameEn": data.get("productNameEn").or_else(|| data.get("nameen"))
            .and_then(Value::as_str).unwrap_or(product_name.as_str()),
        "productSku": data.get("productSku").or_else(|| data.get("sku"))
            .map(value_to_string).unwrap_or_default(),
        "productImage": data.get("bigImage").or_else(|| data.get("bigimg"))
            .or_else(|| data.get("productImage"))
            .and_then(Value::as_str)
            .or_else(|| image_set.first().map(String::as_str))
            .unwrap_or(""),
        "productImageSet": image_set,
        "productType": data.get("productType").or_else(|| data.get("producttype"))
            .and_then(Value::as_str).unwrap_or("ORDINARY_PRODUCT"),
        "productWeight": data.get("productWeight").or_else(|| data.get("weight"))
            .and_then(|value| value.as_f64()),
        "productUnit": data.get("productUnit").or_else(|| data.get("unit")).and_then(Value::as_str),
        "categoryId": data.get("categoryId").or_else(|| data.get("categoryid")).and_then(Value::as_str),
        "categoryName": category_name,
        "sellPrice": parse_price(data.get("sellPrice").or_else(|| data.get("sellprice"))),
        "description": data.get("description").and_then(Value::as_str),
        "variants": variants,
    })
}

fn int_param(params: &Value, keys: &[&str]) -> Option<i64> {
    keys.iter().find_map(|key| {
        params.get(*key).and_then(|value| match value {
            Value::Number(number) => number.as_i64(),
            Value::String(text) => text.parse().ok(),
            _ => None,
        })
    })
}

fn number_param(params: &Value, key: &str) -> Option<f64> {
    params.get(key).and_then(|value| match value {
        Value::Number(number) => number.as_f64(),
        Value::String(text) => text.parse().ok(),
        _ => None,
    })
}

fn string_param(params: &Value, keys: &[&str]) -> Option<String> {
    keys.iter()
        .find_map(|key| params.get(*key).and_then(Value::as_str))
        .map(str::to_string)
}

fn value_to_string(value: &Value) -> String {
    match value {
        Value::String(text) => text.clone(),
        other => other.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn price_parsing_matches_node() {
        assert_eq!(parse_price(Some(&json!(12.5))), 12.5);
        assert_eq!(parse_price(Some(&json!("US $8.99 / piece"))), 8.99);
        assert_eq!(parse_price(Some(&json!("no price"))), 10.0);
        assert_eq!(parse_price(None), 10.0);
    }

    #[test]
    fn titles_fall_back_like_node() {
        assert_eq!(clean_title(Some("Raw"), Some(" Clean ")), "Clean");
        assert_eq!(clean_title(Some(r#"["First","Second"]"#), None), "First");
        assert_eq!(clean_title(None, None), "CJ Dropship Product");
    }
}
