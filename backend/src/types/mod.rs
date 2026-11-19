//! Domain types ported from `server/types/*.ts` and `server/config/constants.ts`.

use serde::{Deserialize, Serialize};

/// Mirrors the Prisma `OrderStatus` enum. Wire casing is SCREAMING_SNAKE_CASE
/// and must not change: the client and stored rows depend on it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
#[sqlx(type_name = "OrderStatus", rename_all = "SCREAMING_SNAKE_CASE")]
pub enum OrderStatus {
    PendingHold,
    HoldExpired,
    Processing,
    DispatchedToSupplier,
    FailedBilling,
    SupplierProcessing,
    Shipped,
    Delivered,
    Cancelled,
    Refunded,
    ManualReview,
}

impl OrderStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::PendingHold => "PENDING_HOLD",
            Self::HoldExpired => "HOLD_EXPIRED",
            Self::Processing => "PROCESSING",
            Self::DispatchedToSupplier => "DISPATCHED_TO_SUPPLIER",
            Self::FailedBilling => "FAILED_BILLING",
            Self::SupplierProcessing => "SUPPLIER_PROCESSING",
            Self::Shipped => "SHIPPED",
            Self::Delivered => "DELIVERED",
            Self::Cancelled => "CANCELLED",
            Self::Refunded => "REFUNDED",
            Self::ManualReview => "MANUAL_REVIEW",
        }
    }

    pub fn parse(value: &str) -> Option<Self> {
        Some(match value {
            "PENDING_HOLD" => Self::PendingHold,
            "HOLD_EXPIRED" => Self::HoldExpired,
            "PROCESSING" => Self::Processing,
            "DISPATCHED_TO_SUPPLIER" => Self::DispatchedToSupplier,
            "FAILED_BILLING" => Self::FailedBilling,
            "SUPPLIER_PROCESSING" => Self::SupplierProcessing,
            "SHIPPED" => Self::Shipped,
            "DELIVERED" => Self::Delivered,
            "CANCELLED" => Self::Cancelled,
            "REFUNDED" => Self::Refunded,
            "MANUAL_REVIEW" => Self::ManualReview,
            _ => return None,
        })
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
#[sqlx(type_name = "SupplierType", rename_all = "SCREAMING_SNAKE_CASE")]
pub enum SupplierType {
    Cj,
    Zendrop,
    Custom,
}

impl SupplierType {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Cj => "CJ",
            Self::Zendrop => "ZENDROP",
            Self::Custom => "CUSTOM",
        }
    }

    pub fn parse(value: &str) -> Option<Self> {
        Some(match value {
            "CJ" => Self::Cj,
            "ZENDROP" => Self::Zendrop,
            "CUSTOM" => Self::Custom,
            _ => return None,
        })
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
#[sqlx(type_name = "FulfillmentStatus", rename_all = "SCREAMING_SNAKE_CASE")]
pub enum FulfillmentStatus {
    Pending,
    Processing,
    InTransit,
    OutForDelivery,
    Delivered,
    Failed,
}

impl FulfillmentStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Pending => "PENDING",
            Self::Processing => "PROCESSING",
            Self::InTransit => "IN_TRANSIT",
            Self::OutForDelivery => "OUT_FOR_DELIVERY",
            Self::Delivered => "DELIVERED",
            Self::Failed => "FAILED",
        }
    }

    pub fn parse(value: &str) -> Option<Self> {
        Some(match value {
            "PENDING" => Self::Pending,
            "PROCESSING" => Self::Processing,
            "IN_TRANSIT" => Self::InTransit,
            "OUT_FOR_DELIVERY" => Self::OutForDelivery,
            "DELIVERED" => Self::Delivered,
            "FAILED" => Self::Failed,
            _ => return None,
        })
    }
}

/// `StoreAddress` from `server/types/order.types.ts`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StoreAddress {
    pub first_name: Option<String>,
    pub last_name: Option<String>,
    pub name: String,
    pub address1: String,
    pub address2: Option<String>,
    pub city: String,
    pub province: String,
    pub province_code: Option<String>,
    pub zip: String,
    pub country: String,
    pub country_code: String,
    pub phone: Option<String>,
}

/// `StoreLineItem` from `server/types/order.types.ts`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StoreLineItem {
    pub id: serde_json::Value,
    pub product_id: Option<serde_json::Value>,
    pub variant_id: serde_json::Value,
    pub title: String,
    pub variant_title: Option<String>,
    pub sku: String,
    pub quantity: i32,
    pub price: serde_json::Value,
    pub grams: Option<i64>,
}

/// `StoreOrderPayload` from `server/types/order.types.ts`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StoreOrderPayload {
    pub id: serde_json::Value,
    pub admin_graphql_api_id: Option<String>,
    pub name: String,
    pub order_number: serde_json::Value,
    pub created_at: String,
    pub cancelled_at: Option<String>,
    pub cancel_reason: Option<String>,
    pub email: String,
    pub phone: Option<String>,
    #[serde(default = "default_currency")]
    pub currency: String,
    pub total_price: serde_json::Value,
    pub subtotal_price: serde_json::Value,
    pub total_shipping_price_set: Option<TotalShippingPriceSet>,
    pub total_tax: Option<serde_json::Value>,
    #[serde(default = "default_financial_status")]
    pub financial_status: String,
    pub shipping_address: Option<StoreAddress>,
    pub line_items: Vec<StoreLineItem>,
}

fn default_currency() -> String {
    "USD".to_string()
}

fn default_financial_status() -> String {
    "paid".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TotalShippingPriceSet {
    pub shop_money: Option<ShopMoney>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShopMoney {
    pub amount: String,
    pub currency_code: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OrderInspectionItem {
    pub title: String,
    #[serde(rename = "storeSku")]
    pub store_sku: String,
    pub quantity: i32,
    pub price: f64,
    #[serde(rename = "mappedSupplierSku")]
    pub mapped_supplier_sku: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OrderInspection {
    pub id: String,
    #[serde(rename = "externalOrderId")]
    pub external_order_id: String,
    #[serde(rename = "orderNumber")]
    pub order_number: String,
    #[serde(rename = "customerEmail")]
    pub customer_email: String,
    pub status: String,
    #[serde(rename = "totalPrice")]
    pub total_price: f64,
    #[serde(rename = "holdExpiresAt")]
    pub hold_expires_at: chrono::DateTime<chrono::Utc>,
    #[serde(rename = "supplierOrderId")]
    pub supplier_order_id: Option<String>,
    #[serde(rename = "supplierType")]
    pub supplier_type: Option<String>,
    pub items: Vec<OrderInspectionItem>,
}

// ---------------------------------------------------------------------------
// CJ / Zendrop wire types (server/types/supplier.types.ts)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CjCreateOrderProduct {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub vid: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sku: Option<String>,
    pub quantity: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CjCreateOrderPayload {
    #[serde(rename = "orderNumber")]
    pub order_number: String,
    #[serde(rename = "shippingCountryCode")]
    pub shipping_country_code: String,
    #[serde(rename = "shippingCountry")]
    pub shipping_country: String,
    #[serde(rename = "shippingProvince")]
    pub shipping_province: String,
    #[serde(rename = "shippingCity")]
    pub shipping_city: String,
    #[serde(rename = "shippingAddress")]
    pub shipping_address: String,
    #[serde(rename = "shippingAddress2", skip_serializing_if = "Option::is_none")]
    pub shipping_address2: Option<String>,
    #[serde(rename = "shippingCustomerName")]
    pub shipping_customer_name: String,
    #[serde(rename = "shippingZip")]
    pub shipping_zip: String,
    #[serde(rename = "shippingPhone")]
    pub shipping_phone: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub email: Option<String>,
    #[serde(rename = "fromCountryCode", skip_serializing_if = "Option::is_none")]
    pub from_country_code: Option<String>,
    #[serde(rename = "logisticName", skip_serializing_if = "Option::is_none")]
    pub logistic_name: Option<String>,
    #[serde(rename = "payType", skip_serializing_if = "Option::is_none")]
    pub pay_type: Option<i32>,
    #[serde(rename = "isSandbox", skip_serializing_if = "Option::is_none")]
    pub is_sandbox: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub remark: Option<String>,
    pub products: Vec<CjCreateOrderProduct>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CjOrderData {
    #[serde(rename = "orderId")]
    pub order_id: String,
    #[serde(rename = "orderNum")]
    pub order_num: Option<String>,
    #[serde(rename = "orderNumber")]
    pub order_number: Option<String>,
    #[serde(rename = "orderAmount")]
    pub order_amount: Option<f64>,
    #[serde(rename = "postageAmount")]
    pub postage_amount: Option<f64>,
    #[serde(rename = "productAmount")]
    pub product_amount: Option<f64>,
    #[serde(rename = "orderStatus")]
    pub order_status: Option<String>,
    #[serde(rename = "cjOrderCode")]
    pub cj_order_code: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CjOrderResponse {
    pub code: i64,
    pub result: bool,
    pub message: String,
    pub data: Option<CjOrderData>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CjSourcingQueryPayload {
    #[serde(rename = "productUrl")]
    pub product_url: String,
    #[serde(rename = "productName")]
    pub product_name: Option<String>,
    #[serde(rename = "productImage")]
    pub product_image: Option<String>,
    #[serde(rename = "targetPrice")]
    pub target_price: Option<f64>,
    #[serde(rename = "estimatedDailyOrders")]
    pub estimated_daily_orders: Option<i32>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ZendropAddress {
    pub name: String,
    pub address1: String,
    pub address2: Option<String>,
    pub city: String,
    pub province: String,
    pub zip: String,
    pub country: String,
    pub phone: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ZendropLineItem {
    pub variant_id: Option<String>,
    pub sku: Option<String>,
    pub quantity: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ZendropOrderPayload {
    pub order_id: String,
    pub shipping_address: ZendropAddress,
    pub line_items: Vec<ZendropLineItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ZendropOrderResponse {
    pub success: bool,
    pub order_id: String,
    pub status: String,
    pub total: f64,
    pub error: Option<String>,
    pub id: Option<String>,
    pub fulfillment_status: Option<String>,
    pub tracking_number: Option<String>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn order_status_wire_format_is_stable() {
        assert_eq!(OrderStatus::PendingHold.as_str(), "PENDING_HOLD");
        assert_eq!(
            OrderStatus::DispatchedToSupplier.as_str(),
            "DISPATCHED_TO_SUPPLIER"
        );
        for status in [
            OrderStatus::PendingHold,
            OrderStatus::HoldExpired,
            OrderStatus::Processing,
            OrderStatus::DispatchedToSupplier,
            OrderStatus::FailedBilling,
            OrderStatus::SupplierProcessing,
            OrderStatus::Shipped,
            OrderStatus::Delivered,
            OrderStatus::Cancelled,
            OrderStatus::Refunded,
            OrderStatus::ManualReview,
        ] {
            assert_eq!(OrderStatus::parse(status.as_str()), Some(status));
        }
        assert_eq!(OrderStatus::parse("PendingHold"), None);
    }

    #[test]
    fn supplier_type_round_trips() {
        assert_eq!(SupplierType::Cj.as_str(), "CJ");
        assert_eq!(SupplierType::parse("ZENDROP"), Some(SupplierType::Zendrop));
        assert_eq!(SupplierType::parse("cj"), None);
    }

    #[test]
    fn fulfillment_status_round_trips() {
        for status in [
            FulfillmentStatus::Pending,
            FulfillmentStatus::Processing,
            FulfillmentStatus::InTransit,
            FulfillmentStatus::OutForDelivery,
            FulfillmentStatus::Delivered,
            FulfillmentStatus::Failed,
        ] {
            assert_eq!(FulfillmentStatus::parse(status.as_str()), Some(status));
        }
    }
}
