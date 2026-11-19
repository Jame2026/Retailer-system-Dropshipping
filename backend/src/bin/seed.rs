//! Port of `server/prisma/seed.ts` to sqlx + bcrypt.
//!
//! Seeds the four admin accounts, two SKU mappings, and one sample order.
//! Every write is an upsert keyed on the same unique columns Prisma used, so
//! the binary can be run repeatedly against the same database.
//!
//! Run with `cargo run --manifest-path backend/Cargo.toml --bin seed`
//! (or `npm run seed` from the repository root).

use sqlx::{PgPool, Postgres, Transaction};

const BCRYPT_COST: u32 = 10;
const SAMPLE_ORDER_ID: &str = "sample-order-9900112233";

const ADMIN_UPSERT: &str = r#"
INSERT INTO "AdminUser" (id, email, "passwordHash", name, role, "isActive", "createdAt", "updatedAt")
VALUES (gen_random_uuid()::text, $1, $2, $3, $4, true, NOW(), NOW())
ON CONFLICT (email) DO UPDATE SET
  "passwordHash" = CASE WHEN $5 THEN EXCLUDED."passwordHash" ELSE "AdminUser"."passwordHash" END,
  role = EXCLUDED.role,
  "isActive" = true,
  "updatedAt" = NOW()
RETURNING email, role
"#;

const MAPPING_UPSERT: &str = r#"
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
ON CONFLICT ("storeSku") DO UPDATE SET "updatedAt" = NOW()
RETURNING id, "storeSku"
"#;

const ORDER_INSERT: &str = r#"
INSERT INTO "Order" (
  id, "shopifyOrderId", "shopifyOrderNumber", "shopifyCreatedAt", "customerEmail",
  "customerPhone", "shippingName", "shippingAddress1", "shippingAddress2",
  "shippingCity", "shippingProvince", "shippingProvinceCode", "shippingZip",
  "shippingCountry", "shippingCountryCode", currency, "totalPrice", "subtotalPrice",
  "totalShipping", "totalTax", "financialStatus", status, "holdExpiresAt",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
  $14, $15, $16, $17, $18, $19, $20, $21::"OrderStatus", $22, NOW(), NOW()
)
ON CONFLICT ("shopifyOrderId") DO NOTHING
RETURNING id, "shopifyOrderNumber"
"#;

const ORDER_ITEM_INSERT: &str = r#"
INSERT INTO "OrderItem" (
  id, "orderId", "shopifyLineItemId", "shopifyProductId", "shopifyVariantId",
  title, "storeSku", quantity, price, "skuMappingId", "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW()
)
"#;

struct MappingSeed<'a> {
    store_sku: &'a str,
    product_name: &'a str,
    primary_supplier: &'a str,
    primary_supplier_sku: &'a str,
    primary_supplier_pid: Option<&'a str>,
    primary_supplier_vid: Option<&'a str>,
    primary_cost_price: f64,
    primary_shipping_cost: f64,
    backup_supplier: Option<&'a str>,
    backup_supplier_sku: Option<&'a str>,
    backup_supplier_pid: Option<&'a str>,
    backup_supplier_vid: Option<&'a str>,
    backup_cost_price: Option<f64>,
    backup_shipping_cost: Option<f64>,
    markup_multiplier: f64,
    shipping_buffer_usd: f64,
    calculated_selling_price: f64,
}

struct LineItemSeed<'a> {
    line_item_id: &'a str,
    product_id: &'a str,
    variant_id: &'a str,
    title: &'a str,
    store_sku: &'a str,
    quantity: i32,
    price: f64,
    mapping_id: &'a str,
}

/// `cargo run --manifest-path` keeps the caller's working directory, so when the
/// seed runs from the repository root `dotenv` does not find `backend/.env`.
/// Fall back to the file next to `Cargo.toml`.
fn load_env() {
    if dotenvy::dotenv().is_ok() {
        return;
    }
    let manifest_env = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join(".env");
    let _ = dotenvy::from_path(manifest_env);
}

#[tokio::main]
async fn main() {
    load_env();

    if let Err(error) = run().await {
        eprintln!("Seeding error: {error}");
        std::process::exit(1);
    }
}

async fn run() -> Result<(), Box<dyn std::error::Error>> {
    let database_url = std::env::var("DATABASE_URL")
        .map_err(|_| String::from("DATABASE_URL is required (set it in backend/.env)"))?;

    let pool = backend::database::connect_postgres(&database_url).await?;
    // Creates the schema on a fresh database; a no-op once migrations are applied.
    backend::database::run_migrations(&pool).await?;

    println!("Seeding database...");

    let default_admin_pass = bcrypt::hash("admin123", BCRYPT_COST)?;
    let operator_pass = bcrypt::hash("operator123", BCRYPT_COST)?;
    let support_pass = bcrypt::hash("support123", BCRYPT_COST)?;

    // The primary account keeps an existing password on re-seed, matching the
    // Node seed (`update` only touched role/isActive).
    let primary = upsert_admin(
        &pool,
        "battambangprogrammer@gmail.com",
        &default_admin_pass,
        "James Admin",
        "superadmin",
        false,
    )
    .await?;
    let superadmin = upsert_admin(
        &pool,
        "admin@retailer-system.com",
        &default_admin_pass,
        "Lead Superadmin",
        "superadmin",
        true,
    )
    .await?;
    let operator = upsert_admin(
        &pool,
        "operator@retailer-system.com",
        &operator_pass,
        "Fulfillment Operator",
        "operator",
        true,
    )
    .await?;
    let support = upsert_admin(
        &pool,
        "support@retailer-system.com",
        &support_pass,
        "Support Specialist",
        "support",
        true,
    )
    .await?;

    for (label, admin) in [
        ("Primary superadmin", &primary),
        ("Superadmin", &superadmin),
        ("Operator", &operator),
        ("Support", &support),
    ] {
        println!("- {label}: {} (role: {})", admin.0, admin.1);
    }

    let watch = upsert_mapping(
        &pool,
        &MappingSeed {
            store_sku: "RET-WATCH-001-SLV",
            product_name: "Minimalist Stainless Steel Watch - Silver",
            primary_supplier: "CJ",
            primary_supplier_sku: "CJ-WATCH-SLV-9921",
            primary_supplier_pid: Some("CJ-P-100234"),
            primary_supplier_vid: Some("CJ-V-9921"),
            primary_cost_price: 12.5,
            primary_shipping_cost: 4.2,
            backup_supplier: Some("ZENDROP"),
            backup_supplier_sku: Some("ZD-WATCH-SLV-01"),
            backup_supplier_pid: Some("ZD-P-8821"),
            backup_supplier_vid: Some("ZD-V-01"),
            backup_cost_price: Some(13.8),
            backup_shipping_cost: Some(4.5),
            markup_multiplier: 2.5,
            shipping_buffer_usd: 3.0,
            calculated_selling_price: 44.75,
        },
    )
    .await?;

    let bag = upsert_mapping(
        &pool,
        &MappingSeed {
            store_sku: "RET-BAG-002-BLK",
            product_name: "Waterproof Travel Crossbody Bag - Black",
            primary_supplier: "CJ",
            primary_supplier_sku: "CJ-BAG-BLK-4412",
            primary_supplier_pid: Some("CJ-P-55412"),
            primary_supplier_vid: Some("CJ-V-4412"),
            primary_cost_price: 8.0,
            primary_shipping_cost: 3.5,
            backup_supplier: Some("ZENDROP"),
            backup_supplier_sku: Some("ZD-BAG-BLK-02"),
            backup_supplier_pid: None,
            backup_supplier_vid: None,
            backup_cost_price: Some(9.0),
            backup_shipping_cost: Some(3.8),
            markup_multiplier: 2.5,
            shipping_buffer_usd: 3.0,
            calculated_selling_price: 31.75,
        },
    )
    .await?;

    println!("- SKU mappings: {}, {}", watch.1, bag.1);

    let order = seed_sample_order(&pool, &watch.0, &bag.0).await?;
    println!("- Sample order: {} ({})", order.1, SAMPLE_ORDER_ID);
    println!("Seeding complete.");
    Ok(())
}

async fn upsert_admin(
    pool: &PgPool,
    email: &str,
    password_hash: &str,
    name: &str,
    role: &str,
    update_password: bool,
) -> Result<(String, String), sqlx::Error> {
    sqlx::query_as::<_, (String, String)>(ADMIN_UPSERT)
        .bind(email)
        .bind(password_hash)
        .bind(name)
        .bind(role)
        .bind(update_password)
        .fetch_one(pool)
        .await
}

async fn upsert_mapping(
    pool: &PgPool,
    mapping: &MappingSeed<'_>,
) -> Result<(String, String), sqlx::Error> {
    sqlx::query_as::<_, (String, String)>(MAPPING_UPSERT)
        .bind(mapping.store_sku)
        .bind(mapping.product_name)
        .bind(mapping.primary_supplier)
        .bind(mapping.primary_supplier_sku)
        .bind(mapping.primary_supplier_pid)
        .bind(mapping.primary_supplier_vid)
        .bind(mapping.primary_cost_price)
        .bind(mapping.primary_shipping_cost)
        .bind(mapping.backup_supplier)
        .bind(mapping.backup_supplier_sku)
        .bind(mapping.backup_supplier_pid)
        .bind(mapping.backup_supplier_vid)
        .bind(mapping.backup_cost_price)
        .bind(mapping.backup_shipping_cost)
        .bind(mapping.markup_multiplier)
        .bind(mapping.shipping_buffer_usd)
        .bind(mapping.calculated_selling_price)
        .fetch_one(pool)
        .await
}

async fn seed_sample_order(
    pool: &PgPool,
    watch_mapping_id: &str,
    bag_mapping_id: &str,
) -> Result<(String, String), sqlx::Error> {
    let now = chrono::Utc::now();
    let mut tx = pool.begin().await?;

    let created = sqlx::query_as::<_, (String, String)>(ORDER_INSERT)
        .bind(SAMPLE_ORDER_ID)
        .bind("#1001")
        .bind(now)
        .bind("customer@example.com")
        .bind(Some("+1 555-0199"))
        .bind("John Doe")
        .bind("742 Evergreen Terrace")
        .bind(Some("Apt 4B"))
        .bind("Springfield")
        .bind("Oregon")
        .bind(Some("OR"))
        .bind("97477")
        .bind("United States")
        .bind("US")
        .bind("USD")
        .bind(76.5_f64)
        .bind(76.5_f64)
        .bind(0.0_f64)
        .bind(0.0_f64)
        .bind("paid")
        .bind("PENDING_HOLD")
        .bind(now + chrono::Duration::hours(6))
        .fetch_optional(&mut *tx)
        .await?;

    // Items are created with the order only (the Node seed's nested `create`),
    // so re-running keeps the sample order untouched.
    let order = match created {
        Some(order) => {
            insert_line_item(
                &mut tx,
                &order.0,
                &LineItemSeed {
                    line_item_id: "sample-line-item-101",
                    product_id: "sample-product-501",
                    variant_id: "sample-variant-601",
                    title: "Minimalist Stainless Steel Watch - Silver",
                    store_sku: "RET-WATCH-001-SLV",
                    quantity: 1,
                    price: 44.75,
                    mapping_id: watch_mapping_id,
                },
            )
            .await?;
            insert_line_item(
                &mut tx,
                &order.0,
                &LineItemSeed {
                    line_item_id: "sample-line-item-102",
                    product_id: "sample-product-502",
                    variant_id: "sample-variant-602",
                    title: "Waterproof Travel Crossbody Bag - Black",
                    store_sku: "RET-BAG-002-BLK",
                    quantity: 1,
                    price: 31.75,
                    mapping_id: bag_mapping_id,
                },
            )
            .await?;
            order
        }
        None => {
            let existing =
                r#"SELECT id, "shopifyOrderNumber" FROM "Order" WHERE "shopifyOrderId" = $1"#;
            sqlx::query_as::<_, (String, String)>(existing)
                .bind(SAMPLE_ORDER_ID)
                .fetch_one(&mut *tx)
                .await?
        }
    };

    tx.commit().await?;
    Ok(order)
}

async fn insert_line_item(
    tx: &mut Transaction<'_, Postgres>,
    order_id: &str,
    item: &LineItemSeed<'_>,
) -> Result<(), sqlx::Error> {
    sqlx::query(ORDER_ITEM_INSERT)
        .bind(order_id)
        .bind(item.line_item_id)
        .bind(item.product_id)
        .bind(item.variant_id)
        .bind(item.title)
        .bind(item.store_sku)
        .bind(item.quantity)
        .bind(item.price)
        .bind(item.mapping_id)
        .execute(&mut **tx)
        .await?;
    Ok(())
}
