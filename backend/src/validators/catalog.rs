//! Port of `server/validators/catalog.validator.ts`.

use serde::{Deserialize, Serialize};

use crate::error::ApiError;
use crate::types::SupplierType;

use super::common::{is_url, Errors};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateSkuMappingInput {
    #[serde(rename = "storeSku")]
    pub store_sku: String,
    #[serde(rename = "productName")]
    pub product_name: String,
    #[serde(rename = "primarySupplier", default = "default_supplier")]
    pub primary_supplier: SupplierType,
    #[serde(rename = "primarySupplierSku")]
    pub primary_supplier_sku: String,
    #[serde(rename = "primarySupplierPid")]
    pub primary_supplier_pid: Option<String>,
    #[serde(rename = "primarySupplierVid")]
    pub primary_supplier_vid: Option<String>,
    #[serde(rename = "primaryCostPrice")]
    pub primary_cost_price: f64,
    #[serde(rename = "primaryShippingCost", default)]
    pub primary_shipping_cost: f64,

    #[serde(rename = "backupSupplier")]
    pub backup_supplier: Option<SupplierType>,
    #[serde(rename = "backupSupplierSku")]
    pub backup_supplier_sku: Option<String>,
    #[serde(rename = "backupSupplierPid")]
    pub backup_supplier_pid: Option<String>,
    #[serde(rename = "backupSupplierVid")]
    pub backup_supplier_vid: Option<String>,
    #[serde(rename = "backupCostPrice")]
    pub backup_cost_price: Option<f64>,
    #[serde(rename = "backupShippingCost")]
    pub backup_shipping_cost: Option<f64>,

    #[serde(rename = "markupMultiplier", default = "default_multiplier")]
    pub markup_multiplier: f64,
    #[serde(rename = "shippingBufferUsd", default = "default_buffer")]
    pub shipping_buffer_usd: f64,
    #[serde(rename = "calculatedSellingPrice")]
    pub calculated_selling_price: Option<f64>,
    #[serde(rename = "isActive", default = "default_true")]
    pub is_active: bool,
}

fn default_supplier() -> SupplierType {
    SupplierType::Cj
}
fn default_multiplier() -> f64 {
    2.5
}
fn default_buffer() -> f64 {
    3.0
}
fn default_true() -> bool {
    true
}

impl CreateSkuMappingInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        let mut errors = Errors::new();

        errors.add_if(
            self.store_sku.trim().is_empty(),
            "storeSku",
            "Store SKU is required",
        );
        errors.add_if(
            self.product_name.trim().is_empty(),
            "productName",
            "Product name is required",
        );
        errors.add_if(
            self.primary_supplier_sku.trim().is_empty(),
            "primarySupplierSku",
            "Primary supplier SKU is required",
        );
        errors.add_if(
            !(self.primary_cost_price > 0.0),
            "primaryCostPrice",
            "Primary cost price must be positive",
        );
        errors.add_if(
            self.primary_shipping_cost < 0.0,
            "primaryShippingCost",
            "Shipping cost cannot be negative",
        );
        errors.add_if(
            !(self.markup_multiplier > 0.0),
            "markupMultiplier",
            "Markup multiplier must be positive",
        );
        errors.add_if(
            self.shipping_buffer_usd < 0.0,
            "shippingBufferUsd",
            "Shipping buffer cannot be negative",
        );
        errors.add_if(
            matches!(self.backup_cost_price, Some(cost) if !(cost > 0.0)),
            "backupCostPrice",
            "Backup cost price must be positive",
        );
        errors.add_if(
            matches!(self.calculated_selling_price, Some(price) if !(price > 0.0)),
            "calculatedSellingPrice",
            "Selling price must be positive",
        );

        errors.finish()?;
        Ok(self)
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct PricingFormulaInput {
    #[serde(rename = "baseCost")]
    pub base_cost: f64,
    #[serde(rename = "shippingCost", default)]
    pub shipping_cost: f64,
    #[serde(default = "default_multiplier")]
    pub multiplier: f64,
    #[serde(default = "default_buffer")]
    pub buffer: f64,
    #[serde(rename = "charmPricing")]
    pub charm_pricing: Option<bool>,
}

impl PricingFormulaInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        let mut errors = Errors::new();
        errors.add_if(
            !(self.base_cost > 0.0),
            "baseCost",
            "Base cost must be positive",
        );
        errors.add_if(
            self.shipping_cost < 0.0,
            "shippingCost",
            "Shipping cost cannot be negative",
        );
        errors.add_if(
            !(self.multiplier > 0.0),
            "multiplier",
            "Multiplier must be positive",
        );
        errors.add_if(self.buffer < 0.0, "buffer", "Buffer cannot be negative");
        errors.finish()?;
        Ok(self)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SavePricingRulesInput {
    #[serde(rename = "globalMultiplier", default = "default_multiplier")]
    pub global_multiplier: f64,
    #[serde(rename = "shippingBuffer", default = "default_buffer")]
    pub shipping_buffer: f64,
    #[serde(rename = "charmPricingEnabled", default = "default_true")]
    pub charm_pricing_enabled: bool,
    #[serde(rename = "charmCents", default = "default_charm_cents")]
    pub charm_cents: f64,
    #[serde(rename = "minMarginPercent", default = "default_min_margin")]
    pub min_margin_percent: f64,
    #[serde(rename = "holdDurationMinutes", default = "default_hold_minutes")]
    pub hold_duration_minutes: i64,
    #[serde(rename = "autoDispatchEnabled", default = "default_true")]
    pub auto_dispatch_enabled: bool,
    #[serde(rename = "maxAutoFulfillAmount", default = "default_max_fulfill")]
    pub max_auto_fulfill_amount: f64,
    #[serde(rename = "lowBalanceThreshold", default = "default_low_balance")]
    pub low_balance_threshold: f64,
    #[serde(rename = "currencySymbol", default = "default_currency_symbol")]
    pub currency_symbol: String,
    // Optional keys are omitted from the `POST /pricing-rules` response when
    // the caller did not send them, exactly like zod's `undefined` fields.
    #[serde(rename = "cjApiKey", skip_serializing_if = "Option::is_none")]
    pub cj_api_key: Option<String>,
    #[serde(rename = "cjEmail", skip_serializing_if = "Option::is_none")]
    pub cj_email: Option<String>,
    #[serde(rename = "zendropKey", skip_serializing_if = "Option::is_none")]
    pub zendrop_key: Option<String>,
    #[serde(rename = "applyToExistingMappings", default)]
    pub apply_to_existing_mappings: bool,
}

fn default_charm_cents() -> f64 {
    0.99
}
fn default_min_margin() -> f64 {
    40.0
}
fn default_hold_minutes() -> i64 {
    30
}
fn default_max_fulfill() -> f64 {
    300.0
}
fn default_low_balance() -> f64 {
    100.0
}
fn default_currency_symbol() -> String {
    "$".to_string()
}

impl SavePricingRulesInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        let mut errors = Errors::new();

        errors.add_if(
            !(self.global_multiplier > 0.0),
            "globalMultiplier",
            "Multiplier must be positive",
        );
        errors.add_if(
            self.shipping_buffer < 0.0,
            "shippingBuffer",
            "Buffer cannot be negative",
        );
        errors.add_if(
            !(0.0..=0.99).contains(&self.charm_cents),
            "charmCents",
            "Charm cents must be between 0 and 0.99",
        );
        errors.add_if(
            !(0.0..=100.0).contains(&self.min_margin_percent),
            "minMarginPercent",
            "Margin must be between 0 and 100",
        );
        errors.add_if(
            !(0..=1440).contains(&self.hold_duration_minutes),
            "holdDurationMinutes",
            "Hold duration must be between 0 and 1440",
        );
        if self.currency_symbol.chars().count() > 5 {
            errors.add("currencySymbol", "Currency symbol is too long");
        }

        errors.finish()?;
        Ok(self)
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateSourcingQueryInput {
    #[serde(rename = "productUrl")]
    pub product_url: String,
    #[serde(rename = "productName")]
    pub product_name: Option<String>,
    #[serde(rename = "productImage")]
    pub product_image: Option<String>,
    #[serde(rename = "targetPrice")]
    pub target_price: Option<f64>,
    #[serde(rename = "estimatedDailyOrders")]
    pub estimated_daily_orders: Option<i64>,
    pub notes: Option<String>,
    #[serde(rename = "supplierType", default = "default_supplier")]
    pub supplier_type: SupplierType,
}

impl CreateSourcingQueryInput {
    pub fn validate(self) -> Result<Self, ApiError> {
        let mut errors = Errors::new();
        if !is_url(&self.product_url) {
            errors.add("productUrl", "Must be a valid URL");
        }
        errors.add_if(
            matches!(self.target_price, Some(price) if !(price > 0.0)),
            "targetPrice",
            "Target price must be positive",
        );
        errors.add_if(
            matches!(self.estimated_daily_orders, Some(orders) if orders <= 0),
            "estimatedDailyOrders",
            "Estimated daily orders must be positive",
        );
        errors.finish()?;
        Ok(self)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mapping() -> CreateSkuMappingInput {
        CreateSkuMappingInput {
            store_sku: "STORE-1".into(),
            product_name: "Lamp".into(),
            primary_supplier: SupplierType::Cj,
            primary_supplier_sku: "CJ-1".into(),
            primary_supplier_pid: None,
            primary_supplier_vid: None,
            primary_cost_price: 4.0,
            primary_shipping_cost: 0.0,
            backup_supplier: None,
            backup_supplier_sku: None,
            backup_supplier_pid: None,
            backup_supplier_vid: None,
            backup_cost_price: None,
            backup_shipping_cost: None,
            markup_multiplier: 2.5,
            shipping_buffer_usd: 3.0,
            calculated_selling_price: None,
            is_active: true,
        }
    }

    #[test]
    fn valid_mapping_passes() {
        assert!(mapping().validate().is_ok());
    }

    #[test]
    fn zero_cost_rejected() {
        let mut input = mapping();
        input.primary_cost_price = 0.0;
        assert!(input.validate().is_err());
    }

    #[test]
    fn sourcing_requires_url() {
        let input = CreateSourcingQueryInput {
            product_url: "not-a-url".into(),
            product_name: None,
            product_image: None,
            target_price: None,
            estimated_daily_orders: None,
            notes: None,
            supplier_type: SupplierType::Cj,
        };
        assert!(input.validate().is_err());
    }

    #[test]
    fn pricing_rules_defaults_are_valid() {
        let input: SavePricingRulesInput = serde_json::from_value(serde_json::json!({})).unwrap();
        assert!(input.clone().validate().is_ok());
        assert_eq!(input.global_multiplier, 2.5);
        assert_eq!(input.currency_symbol, "$");
    }
}
