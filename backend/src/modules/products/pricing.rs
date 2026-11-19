//! Port of `server/services/pricing.service.ts`.
//!
//! Uses `f64` deliberately: the Node implementation computes with IEEE-754
//! doubles (`Math.round(x * 100) / 100`), and the Prisma columns are
//! `Float`/double precision. Switching to a decimal type here would change the
//! cents the admin UI and supplier orders already show.

use std::sync::RwLock;

use serde::{Deserialize, Serialize};
use sqlx::PgPool;

use crate::config::constants;
use crate::error::ApiError;

/// JavaScript `Math.round`: half up towards +Infinity.
fn js_round(value: f64) -> f64 {
    (value + 0.5).floor()
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct PricingRules {
    pub global_multiplier: f64,
    pub shipping_buffer: f64,
    pub charm_pricing_enabled: bool,
    pub charm_cents: f64,
}

impl Default for PricingRules {
    fn default() -> Self {
        Self {
            global_multiplier: constants::DEFAULT_MARKUP_MULTIPLIER,
            shipping_buffer: constants::DEFAULT_SHIPPING_BUFFER_USD,
            charm_pricing_enabled: true,
            charm_cents: 0.99,
        }
    }
}

#[derive(Debug, Clone, Copy, Deserialize)]
pub struct PricingCalculationInput {
    #[serde(rename = "baseCost")]
    pub base_cost: f64,
    #[serde(rename = "shippingCost", default)]
    pub shipping_cost: f64,
    pub multiplier: Option<f64>,
    pub buffer: Option<f64>,
    #[serde(rename = "charmPricing")]
    pub charm_pricing: Option<bool>,
}

#[derive(Debug, Clone, Copy, Serialize)]
pub struct PricingCalculationResult {
    #[serde(rename = "sellingPrice")]
    pub selling_price: f64,
    #[serde(rename = "baseCost")]
    pub base_cost: f64,
    #[serde(rename = "shippingCost")]
    pub shipping_cost: f64,
    pub multiplier: f64,
    pub buffer: f64,
    #[serde(rename = "profitMarginUsd")]
    pub profit_margin_usd: f64,
    #[serde(rename = "marginPercent")]
    pub margin_percent: f64,
}

#[derive(Debug)]
pub struct PricingService {
    rules: RwLock<PricingRules>,
}

impl Default for PricingService {
    fn default() -> Self {
        Self::new()
    }
}

impl PricingService {
    pub fn new() -> Self {
        Self {
            rules: RwLock::new(PricingRules::default()),
        }
    }

    pub fn set_global_rules(
        &self,
        multiplier: f64,
        buffer: f64,
        charm_pricing: bool,
        charm_cents: f64,
    ) {
        let mut rules = self.rules.write().expect("pricing lock poisoned");
        if multiplier > 0.0 {
            rules.global_multiplier = multiplier;
        }
        if buffer >= 0.0 {
            rules.shipping_buffer = buffer;
        }
        rules.charm_pricing_enabled = charm_pricing;
        if (0.0..=0.99).contains(&charm_cents) {
            rules.charm_cents = charm_cents;
        }
    }

    pub fn global_rules(&self) -> PricingRules {
        *self.rules.read().expect("pricing lock poisoned")
    }

    /// Loads `pricing.*` AppSetting overrides. Errors are swallowed on purpose:
    /// the Node implementation starts with defaults if settings are unavailable.
    pub async fn initialize(&self, pool: &PgPool) {
        let rows: Result<Vec<(String, String)>, _> =
            sqlx::query_as("SELECT key, value FROM \"AppSetting\" WHERE key LIKE 'pricing.%'")
                .fetch_all(pool)
                .await;

        let Ok(rows) = rows else {
            tracing::warn!("could not load pricing settings; using defaults");
            return;
        };

        let mut rules = self.rules.write().expect("pricing lock poisoned");
        for (key, raw) in rows {
            let Ok(value) = serde_json::from_str::<serde_json::Value>(&raw) else {
                continue;
            };
            match key.as_str() {
                "pricing.globalMultiplier" => {
                    if let Some(number) = value.as_f64() {
                        rules.global_multiplier = number;
                    }
                }
                "pricing.shippingBuffer" => {
                    if let Some(number) = value.as_f64() {
                        rules.shipping_buffer = number;
                    }
                }
                "pricing.charmPricingEnabled" => {
                    if let Some(flag) = value.as_bool() {
                        rules.charm_pricing_enabled = flag;
                    }
                }
                "pricing.charmCents" => {
                    if let Some(number) = value.as_f64() {
                        rules.charm_cents = number;
                    }
                }
                _ => {}
            }
        }
    }

    pub fn calculate_selling_price(
        &self,
        input: PricingCalculationInput,
    ) -> Result<PricingCalculationResult, ApiError> {
        let rules = self.global_rules();

        let base_cost = input.base_cost;
        let shipping_cost = input.shipping_cost;
        let multiplier = input.multiplier.unwrap_or(rules.global_multiplier);
        let buffer = input.buffer.unwrap_or(rules.shipping_buffer);

        if base_cost < 0.0 || shipping_cost < 0.0 || multiplier <= 0.0 || buffer < 0.0 {
            return Err(ApiError::bad("Invalid pricing parameters provided"));
        }

        let use_charm = input.charm_pricing.unwrap_or_else(|| {
            if input.multiplier.is_none() {
                rules.charm_pricing_enabled
            } else {
                false
            }
        });

        let total_cost = base_cost + shipping_cost;
        let mut raw_selling_price = total_cost * multiplier + buffer;
        if use_charm {
            raw_selling_price = self.to_charm_price(raw_selling_price, rules.charm_cents);
        }

        let selling_price = js_round(raw_selling_price * 100.0) / 100.0;
        let profit_margin_usd = js_round((selling_price - total_cost) * 100.0) / 100.0;
        let margin_percent = if selling_price > 0.0 {
            js_round((profit_margin_usd / selling_price) * 10000.0) / 100.0
        } else {
            0.0
        };

        Ok(PricingCalculationResult {
            selling_price,
            base_cost,
            shipping_cost,
            multiplier,
            buffer,
            profit_margin_usd,
            margin_percent,
        })
    }

    pub fn to_charm_price(&self, price: f64, charm_cents: f64) -> f64 {
        price.floor() + charm_cents
    }

    /// `applyGlobalPricing`: recalculates every SKU mapping and its variants.
    pub async fn apply_global_pricing(
        &self,
        pool: &PgPool,
        multiplier: f64,
        buffer: f64,
        charm_pricing: bool,
        charm_cents: f64,
    ) -> Result<u64, ApiError> {
        self.set_global_rules(multiplier, buffer, charm_pricing, charm_cents);

        let mappings: Vec<(String, f64, f64)> = sqlx::query_as(
            "SELECT id, \"primaryCostPrice\", \"primaryShippingCost\" FROM \"SkuMapping\"",
        )
        .fetch_all(pool)
        .await?;

        let mut transaction = pool.begin().await?;
        let mut updated = 0u64;

        for (id, cost, shipping) in mappings {
            let calculation = self.calculate_selling_price(PricingCalculationInput {
                base_cost: cost,
                shipping_cost: shipping,
                multiplier: Some(multiplier),
                buffer: Some(buffer),
                charm_pricing: Some(charm_pricing),
            })?;

            sqlx::query(
                r#"UPDATE "SkuMapping"
                   SET "markupMultiplier" = $1, "shippingBufferUsd" = $2, "calculatedSellingPrice" = $3
                   WHERE id = $4"#,
            )
            .bind(multiplier)
            .bind(buffer)
            .bind(calculation.selling_price)
            .bind(&id)
            .execute(&mut *transaction)
            .await?;

            sqlx::query(r#"UPDATE "ProductVariant" SET price = $1 WHERE "skuMappingId" = $2"#)
                .bind(calculation.selling_price)
                .bind(&id)
                .execute(&mut *transaction)
                .await?;

            updated += 1;
        }

        transaction.commit().await?;
        Ok(updated)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn applies_multiplier_buffer_and_charm_pricing() {
        let service = PricingService::new();

        // (10 + 2) * 2.5 + 3 = 33 -> charm -> 33.99
        let result = service
            .calculate_selling_price(PricingCalculationInput {
                base_cost: 10.0,
                shipping_cost: 2.0,
                multiplier: None,
                buffer: None,
                charm_pricing: None,
            })
            .unwrap();

        assert_eq!(result.selling_price, 33.99);
        assert_eq!(result.profit_margin_usd, 21.99);
        assert_eq!(result.margin_percent, 64.7);
    }

    #[test]
    fn explicit_multiplier_disables_charm_pricing() {
        let service = PricingService::new();
        let result = service
            .calculate_selling_price(PricingCalculationInput {
                base_cost: 10.0,
                shipping_cost: 0.0,
                multiplier: Some(2.0),
                buffer: Some(0.0),
                charm_pricing: None,
            })
            .unwrap();
        assert_eq!(result.selling_price, 20.0);
    }

    #[test]
    fn rounds_like_javascript() {
        assert_eq!(js_round(2.5), 3.0);
        assert_eq!(js_round(2.4), 2.0);
        assert_eq!(js_round(-2.5), -2.0);
    }

    #[test]
    fn rejects_negative_parameters() {
        let service = PricingService::new();
        assert!(service
            .calculate_selling_price(PricingCalculationInput {
                base_cost: -1.0,
                shipping_cost: 0.0,
                multiplier: None,
                buffer: None,
                charm_pricing: None,
            })
            .is_err());
    }

    #[test]
    fn charm_price_is_floor_plus_cents() {
        let service = PricingService::new();
        assert_eq!(service.to_charm_price(12.4, 0.99), 12.99);
        assert_eq!(service.to_charm_price(12.0, 0.99), 12.99);
    }

    #[test]
    fn global_rules_ignore_out_of_range_values() {
        let service = PricingService::new();
        service.set_global_rules(0.0, -1.0, false, 1.5);
        let rules = service.global_rules();
        assert_eq!(
            rules.global_multiplier,
            constants::DEFAULT_MARKUP_MULTIPLIER
        );
        assert_eq!(
            rules.shipping_buffer,
            constants::DEFAULT_SHIPPING_BUFFER_USD
        );
        assert_eq!(rules.charm_cents, 0.99);
    }
}
