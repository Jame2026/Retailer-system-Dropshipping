-- DS-50: Zendrop is no longer a supplier.
-- Checked on the dev database 2026-12-18: no Order, Fulfillment, BillingTransaction or
-- SourcingRequest row used ZENDROP; only two seed SKU mappings named it as backup supplier.
-- History rows are deliberately not rewritten: if another database has Zendrop orders, the enum
-- cast below fails and the migration stops, so someone decides what those records should say.

-- One transaction: the data fixes and the enum change succeed or fail together.
BEGIN;

-- A Zendrop backup is dropped with its Zendrop-specific SKU, ids and costs.
UPDATE "SkuMapping"
SET "backupSupplier" = NULL,
    "backupSupplierSku" = NULL,
    "backupSupplierPid" = NULL,
    "backupSupplierVid" = NULL,
    "backupCostPrice" = NULL,
    "backupShippingCost" = 0
WHERE "backupSupplier" = 'ZENDROP';

-- A mapping whose primary supplier was Zendrop becomes manual fulfilment (never auto-dispatched).
UPDATE "SkuMapping" SET "primarySupplier" = 'CUSTOM' WHERE "primarySupplier" = 'ZENDROP';

-- AlterEnum
CREATE TYPE "SupplierType_new" AS ENUM ('CJ', 'CUSTOM');
ALTER TABLE "public"."SkuMapping" ALTER COLUMN "backupSupplier" DROP DEFAULT;
ALTER TABLE "public"."SkuMapping" ALTER COLUMN "primarySupplier" DROP DEFAULT;
ALTER TABLE "public"."SourcingRequest" ALTER COLUMN "supplierType" DROP DEFAULT;
ALTER TABLE "SkuMapping" ALTER COLUMN "primarySupplier" TYPE "SupplierType_new" USING ("primarySupplier"::text::"SupplierType_new");
ALTER TABLE "SkuMapping" ALTER COLUMN "backupSupplier" TYPE "SupplierType_new" USING ("backupSupplier"::text::"SupplierType_new");
ALTER TABLE "SourcingRequest" ALTER COLUMN "supplierType" TYPE "SupplierType_new" USING ("supplierType"::text::"SupplierType_new");
ALTER TABLE "Order" ALTER COLUMN "supplierType" TYPE "SupplierType_new" USING ("supplierType"::text::"SupplierType_new");
ALTER TABLE "Fulfillment" ALTER COLUMN "supplierType" TYPE "SupplierType_new" USING ("supplierType"::text::"SupplierType_new");
ALTER TABLE "BillingTransaction" ALTER COLUMN "supplierType" TYPE "SupplierType_new" USING ("supplierType"::text::"SupplierType_new");
ALTER TYPE "SupplierType" RENAME TO "SupplierType_old";
ALTER TYPE "SupplierType_new" RENAME TO "SupplierType";
DROP TYPE "public"."SupplierType_old";
ALTER TABLE "SkuMapping" ALTER COLUMN "primarySupplier" SET DEFAULT 'CJ';
ALTER TABLE "SourcingRequest" ALTER COLUMN "supplierType" SET DEFAULT 'CJ';
COMMIT;

-- AlterTable
ALTER TABLE "SkuMapping" ALTER COLUMN "backupSupplier" DROP DEFAULT;

