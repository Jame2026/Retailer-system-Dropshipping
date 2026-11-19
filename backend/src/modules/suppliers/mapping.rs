//! Port of `server/services/mapping.service.ts` (SKU → supplier resolution).

use serde::{Deserialize, Serialize};
use sqlx::{FromRow, PgPool};

use crate::error::ApiError;
use crate::modules::products::pricing::{PricingCalculationInput, PricingService};
use crate::types::SupplierType;

/// The CJ fallback cost used when a store SKU has no mapping. Kept as literals
/// because they are business constants in the Node service, not config.
const FALLBACK_CJ_COST: f64 = 10.0;
const FALLBACK_CJ_SHIPPING: f64 = 3.5;

#[derive(Debug, Clone, Serialize)]
pub struct ResolvedSupplierSku {
    pub supplier: String,
    #[serde(rename = "supplierSku")]
    pub supplier_sku: String,
    #[serde(rename = "supplierPid")]
    pub supplier_pid: Option<String>,
    #[serde(rename = "supplierVid")]
    pub supplier_vid: Option<String>,
    #[serde(rename = "costPrice")]
    pub cost_price: f64,
    #[serde(rename = "shippingCost")]
    pub shipping_cost: f64,
    pub priority: i32,
}

#[derive(Debug, Clone, FromRow)]
pub struct SkuMappingRow {
    pub id: String,
    #[sqlx(rename = "storeSku")]
    pub store_sku: String,
    #[sqlx(rename = "productName")]
    pub product_name: String,
    #[sqlx(rename = "primarySupplier")]
    pub primary_supplier: SupplierType,
    #[sqlx(rename = "primarySupplierSku")]
    pub primary_supplier_sku: String,
    #[sqlx(rename = "primarySupplierPid")]
    pub primary_supplier_pid: Option<String>,
    #[sqlx(rename = "primarySupplierVid")]
    pub primary_supplier_vid: Option<String>,
    #[sqlx(rename = "primaryCostPrice")]
    pub primary_cost_price: f64,
    #[sqlx(rename = "primaryShippingCost")]
    pub primary_shipping_cost: f64,
    #[sqlx(rename = "backupSupplier")]
    pub backup_supplier: Option<SupplierType>,
    #[sqlx(rename = "backupSupplierSku")]
    pub backup_supplier_sku: Option<String>,
    #[sqlx(rename = "backupSupplierPid")]
    pub backup_supplier_pid: Option<String>,
    #[sqlx(rename = "backupSupplierVid")]
    pub backup_supplier_vid: Option<String>,
    #[sqlx(rename = "backupCostPrice")]
    pub backup_cost_price: Option<f64>,
    #[sqlx(rename = "backupShippingCost")]
    pub backup_shipping_cost: Option<f64>,
    #[sqlx(rename = "markupMultiplier")]
    pub markup_multiplier: f64,
    #[sqlx(rename = "shippingBufferUsd")]
    pub shipping_buffer_usd: f64,
    #[sqlx(rename = "calculatedSellingPrice")]
    pub calculated_selling_price: f64,
    #[sqlx(rename = "isActive")]
    pub is_active: bool,
    // The fresh Rust database declares Prisma's `DateTime` columns as
    // `TIMESTAMPTZ` (see migrations/0001_init.sql), so sqlx decodes them as
    // `DateTime<Utc>` and JSON keeps the trailing `Z`.
    #[sqlx(rename = "createdAt")]
    pub created_at: chrono::DateTime<chrono::Utc>,
    #[sqlx(rename = "updatedAt")]
    pub updated_at: chrono::DateTime<chrono::Utc>,
}

impl SkuMappingRow {
    pub fn to_json(&self) -> serde_json::Value {
        let timestamp = |value: chrono::DateTime<chrono::Utc>| {
            value.to_rfc3339_opts(chrono::SecondsFormat::Millis, true)
        };

        serde_json::json!({
            "id": self.id,
            "storeSku": self.store_sku,
            "productName": self.product_name,
            "primarySupplier": self.primary_supplier.as_str(),
            "primarySupplierSku": self.primary_supplier_sku,
            "primarySupplierPid": self.primary_supplier_pid,
            "primarySupplierVid": self.primary_supplier_vid,
            "primaryCostPrice": self.primary_cost_price,
            "primaryShippingCost": self.primary_shipping_cost,
            "backupSupplier": self.backup_supplier.map(|supplier| supplier.as_str()),
            "backupSupplierSku": self.backup_supplier_sku,
            "backupSupplierPid": self.backup_supplier_pid,
            "backupSupplierVid": self.backup_supplier_vid,
            "backupCostPrice": self.backup_cost_price,
            "backupShippingCost": self.backup_shipping_cost,
            "markupMultiplier": self.markup_multiplier,
            "shippingBufferUsd": self.shipping_buffer_usd,
            "calculatedSellingPrice": self.calculated_selling_price,
            "isActive": self.is_active,
            "createdAt": timestamp(self.created_at),
            "updatedAt": timestamp(self.updated_at),
        })
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateSkuMappingDto {
    #[serde(rename = "storeSku")]
    pub store_sku: String,
    #[serde(rename = "productName")]
    pub product_name: String,
    #[serde(rename = "primarySupplier")]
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
    #[serde(rename = "markupMultiplier")]
    pub markup_multiplier: Option<f64>,
    #[serde(rename = "shippingBufferUsd")]
    pub shipping_buffer_usd: Option<f64>,
    #[serde(rename = "calculatedSellingPrice")]
    pub calculated_selling_price: Option<f64>,
}

pub struct MappingService;

impl MappingService {
    /// Resolves a store SKU to a supplier SKU, falling back to CJ for products
    /// that exist only in the CJ catalog.
    pub async fn resolve_sku(
        pool: &PgPool,
        store_sku: &str,
        use_backup: bool,
    ) -> Result<ResolvedSupplierSku, ApiError> {
        let mapping: Option<SkuMappingRow> = sqlx::query_as(
            r#"SELECT * FROM "SkuMapping" WHERE "storeSku" = $1 AND "isActive" = true LIMIT 1"#,
        )
        .bind(store_sku)
        .fetch_optional(pool)
        .await?;

        if let Some(mapping) = mapping {
            if !use_backup && !mapping.primary_supplier_sku.is_empty() {
                return Ok(ResolvedSupplierSku {
                    supplier: mapping.primary_supplier.as_str().to_string(),
                    supplier_sku: mapping.primary_supplier_sku,
                    supplier_pid: mapping.primary_supplier_pid,
                    supplier_vid: mapping.primary_supplier_vid,
                    cost_price: mapping.primary_cost_price,
                    shipping_cost: mapping.primary_shipping_cost,
                    priority: 1,
                });
            }

            if let (Some(backup_sku), Some(backup_supplier)) =
                (mapping.backup_supplier_sku, mapping.backup_supplier)
            {
                return Ok(ResolvedSupplierSku {
                    supplier: backup_supplier.as_str().to_string(),
                    supplier_sku: backup_sku,
                    supplier_pid: mapping.backup_supplier_pid,
                    supplier_vid: mapping.backup_supplier_vid,
                    cost_price: mapping
                        .backup_cost_price
                        .unwrap_or(mapping.primary_cost_price),
                    shipping_cost: mapping
                        .backup_shipping_cost
                        .unwrap_or(mapping.primary_shipping_cost),
                    priority: 2,
                });
            }
        }

        let cleaned_sku = store_sku.strip_prefix("CJ-").unwrap_or(store_sku);
        Ok(ResolvedSupplierSku {
            supplier: SupplierType::Cj.as_str().to_string(),
            supplier_sku: cleaned_sku.to_string(),
            supplier_pid: Some(cleaned_sku.to_string()),
            supplier_vid: None,
            cost_price: FALLBACK_CJ_COST,
            shipping_cost: FALLBACK_CJ_SHIPPING,
            priority: 1,
        })
    }

    pub async fn upsert_mapping(
        pool: &PgPool,
        pricing: &PricingService,
        data: &CreateSkuMappingDto,
    ) -> Result<SkuMappingRow, ApiError> {
        let calculated = pricing.calculate_selling_price(PricingCalculationInput {
            base_cost: data.primary_cost_price,
            shipping_cost: data.primary_shipping_cost,
            multiplier: data.markup_multiplier,
            buffer: data.shipping_buffer_usd,
            charm_pricing: Some(true),
        })?;

        let final_selling_price = match data.calculated_selling_price {
            Some(price) if price > 0.0 => ((price * 100.0 + 0.5).floor()) / 100.0,
            _ => calculated.selling_price,
        };

        let markup = data.markup_multiplier.unwrap_or(2.5);
        let buffer = data.shipping_buffer_usd.unwrap_or(3.0);

        let mapping: SkuMappingRow = sqlx::query_as(
            r#"
            INSERT INTO "SkuMapping" (
              id, "storeSku", "productName", "primarySupplier", "primarySupplierSku",
              "primarySupplierPid", "primarySupplierVid", "primaryCostPrice", "primaryShippingCost",
              "backupSupplier", "backupSupplierSku", "backupSupplierPid", "backupSupplierVid",
              "backupCostPrice", "backupShippingCost", "markupMultiplier", "shippingBufferUsd",
              "calculatedSellingPrice", "isActive", "createdAt", "updatedAt"
            ) VALUES (
              gen_random_uuid()::text, $1, $2, $3::"SupplierType", $4, $5, $6, $7, $8,
              $9::"SupplierType", $10, $11, $12, $13, $14, $15, $16, $17, true, NOW(), NOW()
            )
            ON CONFLICT ("storeSku") DO UPDATE SET
              "productName" = EXCLUDED."productName",
              "primarySupplier" = EXCLUDED."primarySupplier",
              "primarySupplierSku" = EXCLUDED."primarySupplierSku",
              "primarySupplierPid" = EXCLUDED."primarySupplierPid",
              "primarySupplierVid" = EXCLUDED."primarySupplierVid",
              "primaryCostPrice" = EXCLUDED."primaryCostPrice",
              "primaryShippingCost" = EXCLUDED."primaryShippingCost",
              "backupSupplier" = EXCLUDED."backupSupplier",
              "backupSupplierSku" = EXCLUDED."backupSupplierSku",
              "backupSupplierPid" = EXCLUDED."backupSupplierPid",
              "backupSupplierVid" = EXCLUDED."backupSupplierVid",
              "backupCostPrice" = EXCLUDED."backupCostPrice",
              "backupShippingCost" = EXCLUDED."backupShippingCost",
              "markupMultiplier" = EXCLUDED."markupMultiplier",
              "shippingBufferUsd" = EXCLUDED."shippingBufferUsd",
              "calculatedSellingPrice" = EXCLUDED."calculatedSellingPrice",
              "updatedAt" = NOW()
            RETURNING *
            "#,
        )
        .bind(&data.store_sku)
        .bind(&data.product_name)
        .bind(data.primary_supplier.as_str())
        .bind(&data.primary_supplier_sku)
        .bind(&data.primary_supplier_pid)
        .bind(&data.primary_supplier_vid)
        .bind(data.primary_cost_price)
        .bind(data.primary_shipping_cost)
        .bind(data.backup_supplier.map(|supplier| supplier.as_str()))
        .bind(&data.backup_supplier_sku)
        .bind(&data.backup_supplier_pid)
        .bind(&data.backup_supplier_vid)
        .bind(data.backup_cost_price)
        .bind(data.backup_shipping_cost.unwrap_or(0.0))
        .bind(markup)
        .bind(buffer)
        .bind(final_selling_price)
        .fetch_one(pool)
        .await?;

        sqlx::query(r#"UPDATE "ProductVariant" SET price = $1 WHERE "skuMappingId" = $2"#)
            .bind(final_selling_price)
            .bind(&mapping.id)
            .execute(pool)
            .await?;

        Ok(mapping)
    }

    pub async fn list_mappings(
        pool: &PgPool,
        page: i64,
        limit: i64,
    ) -> Result<serde_json::Value, ApiError> {
        let offset = (page.max(1) - 1) * limit;

        let items: Vec<SkuMappingRow> = sqlx::query_as(
            r#"SELECT * FROM "SkuMapping" ORDER BY "updatedAt" DESC LIMIT $1 OFFSET $2"#,
        )
        .bind(limit)
        .bind(offset)
        .fetch_all(pool)
        .await?;

        let total: i64 = sqlx::query_scalar(r#"SELECT COUNT(*) FROM "SkuMapping""#)
            .fetch_one(pool)
            .await?;

        let total_pages = if limit > 0 {
            (total as f64 / limit as f64).ceil() as i64
        } else {
            1
        };

        Ok(serde_json::json!({
            "items": items.iter().map(SkuMappingRow::to_json).collect::<Vec<_>>(),
            "total": total,
            "page": page,
            "limit": limit,
            "totalPages": total_pages.max(1),
        }))
    }

    /// Unpaginated rows used by the catalog endpoint to overlay live CJ
    /// products, mirroring `prisma.skuMapping.findMany()` in
    /// `mapping.service.ts`.
    pub async fn all_mappings(pool: &PgPool) -> Result<Vec<SkuMappingRow>, ApiError> {
        let rows: Vec<SkuMappingRow> = sqlx::query_as(r#"SELECT * FROM "SkuMapping""#)
            .fetch_all(pool)
            .await?;

        Ok(rows)
    }

    /// Lookup used by the order ingest path to attach mappings to line items.
    pub async fn find_by_store_skus(
        pool: &PgPool,
        store_skus: &[String],
    ) -> Result<Vec<SkuMappingRow>, ApiError> {
        if store_skus.is_empty() {
            return Ok(Vec::new());
        }

        let rows: Vec<SkuMappingRow> =
            sqlx::query_as(r#"SELECT * FROM "SkuMapping" WHERE "storeSku" = ANY($1)"#)
                .bind(store_skus)
                .fetch_all(pool)
                .await?;

        Ok(rows)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cj_prefix_is_stripped_for_fallback() {
        assert_eq!("CJ-ABC123".strip_prefix("CJ-").unwrap(), "ABC123");
        assert_eq!("ABC123".strip_prefix("CJ-").unwrap_or("ABC123"), "ABC123");
    }

    #[test]
    fn supplier_labels_match_postgres_enums() {
        assert_eq!(SupplierType::Cj.as_str(), "CJ");
        assert_eq!(SupplierType::Zendrop.as_str(), "ZENDROP");
        assert_eq!(SupplierType::Custom.as_str(), "CUSTOM");
    }
}
