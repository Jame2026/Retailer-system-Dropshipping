//! Small JavaScript-semantics helpers shared by the order pipeline.
//!
//! Node relies on truthiness (`value || fallback`) and `String(value)` in a few
//! places that matter for parity (idempotency keys, webhook ping detection and
//! the simulated payload). These helpers mirror that behaviour.

use serde_json::Value;

const IMAGE_ELECTRONICS: &str =
    "https://cf.cjdropshipping.com/667bbd9d-e23d-453c-8f31-bd355107f90f.jpg";
const IMAGE_CLOTHING: &str =
    "https://cf.cjdropshipping.com/saleyee-import/4e022bc55ce0462b8086380cc4b06aa9.jpg";

/// JavaScript truthiness for JSON values. Note that every object (including an
/// empty one) and every non-empty array is truthy.
pub fn js_truthy(value: &Value) -> bool {
    match value {
        Value::Null => false,
        Value::Bool(flag) => *flag,
        Value::Number(number) => number.as_f64().map(|n| n != 0.0).unwrap_or(true),
        Value::String(text) => !text.is_empty(),
        Value::Array(items) => !items.is_empty(),
        Value::Object(_) => true,
    }
}

/// `String(value)` for the JSON values that reach order ingestion.
pub fn js_string(value: &Value) -> String {
    match value {
        Value::Null => "null".to_string(),
        Value::Bool(flag) => flag.to_string(),
        Value::Number(number) => number.to_string(),
        Value::String(text) => text.clone(),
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

/// `Number(value)` used by `Number(payload.total_price) || 0`.
///
/// Non-numeric strings (and an unparsable value) collapse to `0`, matching the
/// `NaN || 0` fallback in Node.
pub fn js_number(value: &Value) -> f64 {
    match value {
        Value::Number(number) => number.as_f64().unwrap_or(0.0),
        Value::String(text) => {
            let trimmed = text.trim();
            if trimmed.is_empty() {
                0.0
            } else {
                trimmed.parse::<f64>().unwrap_or(0.0)
            }
        }
        Value::Bool(true) => 1.0,
        _ => 0.0,
    }
}

/// `^\d{15,}$`: CJ variant ids embedded in the storefront variant id.
pub fn is_cj_variant_id(value: &str) -> bool {
    value.len() >= 15 && value.bytes().all(|byte| byte.is_ascii_digit())
}

/// Placeholder image selection copied from `getOrderById` in the Node order
/// controller. Both electronics and the default branch use the same URL.
pub fn placeholder_image(title: &str) -> &'static str {
    let title = title.to_lowercase();
    if title.contains("lamp") || title.contains("charger") || title.contains("speaker") {
        IMAGE_ELECTRONICS
    } else if title.contains("pant") || title.contains("dress") || title.contains("cloth") {
        IMAGE_CLOTHING
    } else {
        IMAGE_ELECTRONICS
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn javascript_truthiness() {
        assert!(!js_truthy(&Value::Null));
        assert!(!js_truthy(&json!(false)));
        assert!(!js_truthy(&json!(0)));
        assert!(!js_truthy(&json!("")));
        assert!(!js_truthy(&json!([])));
        assert!(js_truthy(&json!({})));
        assert!(js_truthy(&json!("CJ")));
        assert!(js_truthy(&json!([0])));
    }

    #[test]
    fn javascript_string_coercion() {
        assert_eq!(js_string(&json!("abc")), "abc");
        assert_eq!(js_string(&json!(42)), "42");
        assert_eq!(js_string(&Value::Null), "null");
        assert_eq!(js_string(&json!([1, null, 3])), "1,,3");
    }

    #[test]
    fn javascript_number_coercion() {
        assert_eq!(js_number(&json!("19.98")), 19.98);
        assert_eq!(js_number(&json!("  ")), 0.0);
        assert_eq!(js_number(&json!("nope")), 0.0);
        assert_eq!(js_number(&json!(7)), 7.0);
        assert_eq!(js_number(&json!(true)), 1.0);
    }

    #[test]
    fn cj_variant_ids_need_fifteen_digits() {
        assert!(is_cj_variant_id("2610300340461623900"));
        assert!(!is_cj_variant_id("26103003404616"));
        assert!(!is_cj_variant_id("2610300340461623900x"));
    }

    #[test]
    fn placeholder_images_follow_title_heuristics() {
        assert_eq!(placeholder_image("RGB Lamp"), IMAGE_ELECTRONICS);
        assert_eq!(placeholder_image("USB Charger"), IMAGE_ELECTRONICS);
        assert_eq!(placeholder_image("Bluetooth Speaker"), IMAGE_ELECTRONICS);
        assert_eq!(placeholder_image("Summer Dress"), IMAGE_CLOTHING);
        assert_eq!(placeholder_image("Cargo Pants"), IMAGE_CLOTHING);
        assert_eq!(placeholder_image("Cotton Cloth"), IMAGE_CLOTHING);
        assert_eq!(placeholder_image("Mystery Product"), IMAGE_ELECTRONICS);
    }
}
