//! Port of `server/validators/order.validator.ts`.

use serde::{Deserialize, Serialize};

use crate::error::ApiError;
use crate::types::SupplierType;

use super::common::{is_email, is_uuid, Errors};

/// `z.union([z.string(), z.number()])`
pub type StringOrNumber = serde_json::Value;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AddressInput {
    pub name: String,
    pub address1: String,
    pub address2: Option<String>,
    pub city: String,
    pub province: String,
    pub province_code: Option<String>,
    pub zip: String,
    #[serde(default = "default_country")]
    pub country: String,
    #[serde(default = "default_country_code")]
    pub country_code: String,
    pub phone: Option<String>,
}

fn default_country() -> String {
    "United States".to_string()
}

fn default_country_code() -> String {
    "US".to_string()
}

impl AddressInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        let mut errors = Errors::new();
        errors.add_if(self.name.trim().is_empty(), "name", "Name is required");
        errors.add_if(
            self.address1.trim().is_empty(),
            "address1",
            "Address line 1 is required",
        );
        errors.add_if(self.city.trim().is_empty(), "city", "City is required");
        errors.add_if(
            self.province.trim().is_empty(),
            "province",
            "State / Province is required",
        );
        errors.add_if(
            self.zip.trim().len() < 5,
            "zip",
            "Valid 5-digit ZIP code is required",
        );
        errors.finish()?;
        Ok(self)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OrderLineItemInput {
    pub id: StringOrNumber,
    pub product_id: Option<StringOrNumber>,
    pub variant_id: StringOrNumber,
    pub title: String,
    pub variant_title: Option<String>,
    pub sku: String,
    pub quantity: i64,
    pub price: StringOrNumber,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StoreOrderInput {
    pub id: StringOrNumber,
    pub admin_graphql_api_id: Option<String>,
    pub name: String,
    pub order_number: StringOrNumber,
    pub created_at: String,
    pub cancelled_at: Option<String>,
    pub email: String,
    pub phone: Option<String>,
    #[serde(default = "default_currency")]
    pub currency: String,
    pub total_price: StringOrNumber,
    pub subtotal_price: StringOrNumber,
    pub financial_status: String,
    pub shipping_address: Option<AddressInput>,
    pub line_items: Vec<OrderLineItemInput>,
}

fn default_currency() -> String {
    "USD".to_string()
}

impl StoreOrderInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        let mut errors = Errors::new();

        if !is_email(&self.email) {
            errors.add("email", "Valid email is required");
        }
        if self.line_items.is_empty() {
            errors.add("line_items", "At least one line item is required");
        }

        for (index, item) in self.line_items.iter().enumerate() {
            if item.title.trim().is_empty() {
                errors.add(&format!("line_items.{index}.title"), "Required");
            }
            if item.sku.trim().is_empty() {
                errors.add(&format!("line_items.{index}.sku"), "Store SKU is required");
            }
            if item.quantity <= 0 {
                errors.add(
                    &format!("line_items.{index}.quantity"),
                    "Quantity must be positive",
                );
            }
        }

        if let Some(address) = &self.shipping_address {
            errors.add_if(
                address.name.trim().is_empty(),
                "shipping_address.name",
                "Name is required",
            );
            errors.add_if(
                address.address1.trim().is_empty(),
                "shipping_address.address1",
                "Address line 1 is required",
            );
            errors.add_if(
                address.city.trim().is_empty(),
                "shipping_address.city",
                "City is required",
            );
            errors.add_if(
                address.province.trim().is_empty(),
                "shipping_address.province",
                "State / Province is required",
            );
            errors.add_if(
                address.zip.trim().len() < 5,
                "shipping_address.zip",
                "Valid 5-digit ZIP code is required",
            );
        } else {
            errors.add("shipping_address", "Address is required");
        }

        errors.finish()?;
        Ok(self)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum OverrideAction {
    ReleaseNow,
    Cancel,
    RetryDispatch,
    SwitchSupplier,
    SetManualReview,
}

impl OverrideAction {
    /// Wire value used in the `Action ... executed successfully` response.
    pub fn as_str(self) -> &'static str {
        match self {
            Self::ReleaseNow => "RELEASE_NOW",
            Self::Cancel => "CANCEL",
            Self::RetryDispatch => "RETRY_DISPATCH",
            Self::SwitchSupplier => "SWITCH_SUPPLIER",
            Self::SetManualReview => "SET_MANUAL_REVIEW",
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct ManualOrderOverrideInput {
    #[serde(rename = "orderId")]
    pub order_id: String,
    pub action: OverrideAction,
    #[serde(rename = "targetSupplier")]
    pub target_supplier: Option<SupplierType>,
    pub notes: Option<String>,
}

impl ManualOrderOverrideInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        let mut errors = Errors::new();
        if !is_uuid(&self.order_id) {
            errors.add("orderId", "Invalid uuid");
        }
        // `targetSupplier` is optional for every action in the Node zod schema,
        // including SWITCH_SUPPLIER (which then dispatches to the primary
        // supplier).
        errors.finish()?;
        Ok(self)
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateOrderAddressInput {
    #[serde(rename = "shippingName")]
    pub shipping_name: String,
    #[serde(rename = "shippingAddress1")]
    pub shipping_address1: String,
    #[serde(rename = "shippingAddress2")]
    pub shipping_address2: Option<String>,
    #[serde(rename = "shippingCity")]
    pub shipping_city: String,
    #[serde(rename = "shippingProvince")]
    pub shipping_province: String,
    #[serde(rename = "shippingZip")]
    pub shipping_zip: String,
    #[serde(rename = "customerPhone")]
    pub customer_phone: Option<String>,
}

impl UpdateOrderAddressInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        let mut errors = Errors::new();
        errors.add_if(
            self.shipping_name.trim().is_empty(),
            "shippingName",
            "Name is required",
        );
        errors.add_if(
            self.shipping_address1.trim().is_empty(),
            "shippingAddress1",
            "Address line 1 is required",
        );
        errors.add_if(
            self.shipping_city.trim().is_empty(),
            "shippingCity",
            "City is required",
        );
        errors.add_if(
            self.shipping_province.trim().is_empty(),
            "shippingProvince",
            "Province is required",
        );
        errors.add_if(
            self.shipping_zip.trim().len() < 5,
            "shippingZip",
            "ZIP code is required",
        );
        errors.finish()?;
        Ok(self)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn line_item(sku: &str, quantity: i64) -> OrderLineItemInput {
        OrderLineItemInput {
            id: json!(1),
            product_id: None,
            variant_id: json!("v1"),
            title: "Item".into(),
            variant_title: None,
            sku: sku.into(),
            quantity,
            price: json!("9.99"),
        }
    }

    fn order(line_items: Vec<OrderLineItemInput>) -> StoreOrderInput {
        StoreOrderInput {
            id: json!(1),
            admin_graphql_api_id: None,
            name: "#1001".into(),
            order_number: json!(1001),
            created_at: "2026-11-18T00:00:00Z".into(),
            cancelled_at: None,
            email: "buyer@example.com".into(),
            phone: None,
            currency: "USD".into(),
            total_price: json!("19.98"),
            subtotal_price: json!("19.98"),
            financial_status: "paid".into(),
            shipping_address: Some(AddressInput {
                name: "Jane".into(),
                address1: "1 Main St".into(),
                address2: None,
                city: "Austin".into(),
                province: "Texas".into(),
                province_code: Some("TX".into()),
                zip: "78701".into(),
                country: "United States".into(),
                country_code: "US".into(),
                phone: None,
            }),
            line_items,
        }
    }

    #[test]
    fn valid_order_passes() {
        assert!(order(vec![line_item("SKU-1", 2)]).validate().is_ok());
    }

    #[test]
    fn empty_line_items_rejected() {
        assert!(order(vec![]).validate().is_err());
    }

    #[test]
    fn non_positive_quantity_rejected() {
        assert!(order(vec![line_item("SKU-1", 0)]).validate().is_err());
    }

    #[test]
    fn missing_address_rejected() {
        let mut input = order(vec![line_item("SKU-1", 1)]);
        input.shipping_address = None;
        assert!(input.validate().is_err());
    }

    #[test]
    fn switch_supplier_target_is_optional() {
        // Matches `manualOrderOverrideSchema`, where targetSupplier is optional
        // even for SWITCH_SUPPLIER.
        let without_target = ManualOrderOverrideInput {
            order_id: "018f4c2e-6a1b-7c3d-9e0f-1a2b3c4d5e6f".into(),
            action: OverrideAction::SwitchSupplier,
            target_supplier: None,
            notes: None,
        };
        assert!(without_target.validate().is_ok());

        let with_target = ManualOrderOverrideInput {
            order_id: "018f4c2e-6a1b-7c3d-9e0f-1a2b3c4d5e6f".into(),
            action: OverrideAction::SwitchSupplier,
            target_supplier: Some(SupplierType::Zendrop),
            notes: None,
        };
        assert!(with_target.validate().is_ok());
    }

    #[test]
    fn override_action_wire_strings() {
        assert_eq!(OverrideAction::ReleaseNow.as_str(), "RELEASE_NOW");
        assert_eq!(OverrideAction::Cancel.as_str(), "CANCEL");
        assert_eq!(OverrideAction::RetryDispatch.as_str(), "RETRY_DISPATCH");
        assert_eq!(OverrideAction::SwitchSupplier.as_str(), "SWITCH_SUPPLIER");
        assert_eq!(
            OverrideAction::SetManualReview.as_str(),
            "SET_MANUAL_REVIEW"
        );
    }

    #[test]
    fn override_action_wire_format() {
        let action: OverrideAction = serde_json::from_value(json!("RELEASE_NOW")).unwrap();
        assert_eq!(action, OverrideAction::ReleaseNow);
        assert!(serde_json::from_value::<OverrideAction>(json!("release_now")).is_err());
    }
}
