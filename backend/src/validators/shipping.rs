//! Port of `server/validators/shipping.validator.ts`.

use serde::{Deserialize, Serialize};

use crate::error::ApiError;

use super::common::Errors;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FreightProduct {
    pub vid: Option<String>,
    pub pid: Option<String>,
    pub sku: Option<String>,
    #[serde(rename = "variantSku")]
    pub variant_sku: Option<String>,
    #[serde(default = "default_quantity")]
    pub quantity: i64,
}

fn default_quantity() -> i64 {
    1
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CalculateFreightInput {
    #[serde(rename = "startCountryCode", default = "default_start_country")]
    pub start_country_code: String,
    #[serde(rename = "endCountryCode")]
    pub end_country_code: String,
    pub products: Vec<FreightProduct>,
}

fn default_start_country() -> String {
    "CN".to_string()
}

impl CalculateFreightInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        let mut errors = Errors::new();

        let end_len = self.end_country_code.trim().chars().count();
        errors.add_if(
            !(2..=4).contains(&end_len),
            "endCountryCode",
            "Country code must be 2-4 characters",
        );

        if self.products.is_empty() {
            errors.add("products", "At least one product is required");
        }
        for (index, product) in self.products.iter().enumerate() {
            errors.add_if(
                product.quantity < 1,
                &format!("products.{index}.quantity"),
                "Quantity must be at least 1",
            );
        }

        errors.finish()?;
        Ok(self)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn defaults_and_validation() {
        let input: CalculateFreightInput = serde_json::from_value(serde_json::json!({
            "endCountryCode": "US",
            "products": [{ "sku": "A-1" }]
        }))
        .unwrap();
        assert_eq!(input.start_country_code, "CN");
        assert_eq!(input.products[0].quantity, 1);
        assert!(input.validate().is_ok());
    }

    #[test]
    fn empty_products_rejected() {
        let input = CalculateFreightInput {
            start_country_code: "CN".into(),
            end_country_code: "US".into(),
            products: vec![],
        };
        assert!(input.validate().is_err());
    }

    #[test]
    fn bad_country_code_rejected() {
        let input = CalculateFreightInput {
            start_country_code: "CN".into(),
            end_country_code: "U".into(),
            products: vec![FreightProduct {
                vid: None,
                pid: None,
                sku: Some("A".into()),
                variant_sku: None,
                quantity: 1,
            }],
        };
        assert!(input.validate().is_err());
    }
}
