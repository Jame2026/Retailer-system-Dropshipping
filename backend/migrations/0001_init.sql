-- Ported from server/prisma/migrations (Prisma is the original migration owner).
-- Generated 2026-11-18T15:02:47Z
--
-- Deviation: Prisma's `DateTime` maps to `TIMESTAMPTZ` (without time zone).
-- sqlx decodes `TIMESTAMP` into `NaiveDateTime` but the port's row structs use
-- `DateTime<Utc>`, which is only compatible with `TIMESTAMPTZ`. This database is
-- created from scratch by sqlx and is never shared with a Prisma migration run,
-- so the columns are declared `TIMESTAMPTZ`; Prisma reads/writes them unchanged.

-- ============================================================
-- 20261005075656_init
-- ============================================================
-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING_HOLD', 'HOLD_EXPIRED', 'PROCESSING', 'DISPATCHED_TO_SUPPLIER', 'FAILED_BILLING', 'SUPPLIER_PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED', 'MANUAL_REVIEW');

-- CreateEnum
CREATE TYPE "SupplierType" AS ENUM ('CJ', 'ZENDROP', 'CUSTOM');

-- CreateEnum
CREATE TYPE "FulfillmentStatus" AS ENUM ('PENDING', 'PROCESSING', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED');

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "shopifyOrderId" TEXT NOT NULL,
    "shopifyOrderNumber" TEXT NOT NULL,
    "shopifyCreatedAt" TIMESTAMPTZ NOT NULL,
    "customerEmail" TEXT NOT NULL,
    "customerPhone" TEXT,
    "shippingName" TEXT NOT NULL,
    "shippingAddress1" TEXT NOT NULL,
    "shippingAddress2" TEXT,
    "shippingCity" TEXT NOT NULL,
    "shippingProvince" TEXT NOT NULL,
    "shippingProvinceCode" TEXT,
    "shippingZip" TEXT NOT NULL,
    "shippingCountry" TEXT NOT NULL DEFAULT 'United States',
    "shippingCountryCode" TEXT NOT NULL DEFAULT 'US',
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "totalPrice" DOUBLE PRECISION NOT NULL,
    "subtotalPrice" DOUBLE PRECISION NOT NULL,
    "totalShipping" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "totalTax" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "financialStatus" TEXT NOT NULL DEFAULT 'paid',
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING_HOLD',
    "holdExpiresAt" TIMESTAMPTZ NOT NULL,
    "releasedAt" TIMESTAMPTZ,
    "dispatchedAt" TIMESTAMPTZ,
    "cancelledAt" TIMESTAMPTZ,
    "supplierType" "SupplierType",
    "supplierOrderId" TEXT,
    "supplierOrderNumber" TEXT,
    "supplierTotalCost" DOUBLE PRECISION,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "lastErrorReason" TEXT,
    "manualReviewNotes" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "shopifyLineItemId" TEXT NOT NULL,
    "shopifyProductId" TEXT,
    "shopifyVariantId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "variantTitle" TEXT,
    "storeSku" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "skuMappingId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SkuMapping" (
    "id" TEXT NOT NULL,
    "storeSku" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "primarySupplier" "SupplierType" NOT NULL DEFAULT 'CJ',
    "primarySupplierSku" TEXT NOT NULL,
    "primarySupplierPid" TEXT,
    "primarySupplierVid" TEXT,
    "primaryCostPrice" DOUBLE PRECISION NOT NULL,
    "primaryShippingCost" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "backupSupplier" "SupplierType" DEFAULT 'ZENDROP',
    "backupSupplierSku" TEXT,
    "backupSupplierPid" TEXT,
    "backupSupplierVid" TEXT,
    "backupCostPrice" DOUBLE PRECISION,
    "backupShippingCost" DOUBLE PRECISION DEFAULT 0.0,
    "markupMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 2.5,
    "shippingBufferUsd" DOUBLE PRECISION NOT NULL DEFAULT 3.0,
    "calculatedSellingPrice" DOUBLE PRECISION NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "SkuMapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductVariant" (
    "id" TEXT NOT NULL,
    "shopifyVariantId" TEXT NOT NULL,
    "shopifyProductId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "costPrice" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "inventoryQuantity" INTEGER NOT NULL DEFAULT 0,
    "skuMappingId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Fulfillment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "supplierType" "SupplierType" NOT NULL,
    "trackingNumber" TEXT NOT NULL,
    "trackingCompany" TEXT NOT NULL DEFAULT 'USPS',
    "trackingUrl" TEXT,
    "status" "FulfillmentStatus" NOT NULL DEFAULT 'PENDING',
    "syncedToShopify" BOOLEAN NOT NULL DEFAULT false,
    "shopifyFulfillmentId" TEXT,
    "syncedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Fulfillment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingTransaction" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "supplierType" "SupplierType" NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" TEXT NOT NULL,
    "supplierPaymentId" TEXT,
    "failureReason" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "BillingTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SourcingRequest" (
    "id" TEXT NOT NULL,
    "productUrl" TEXT NOT NULL,
    "targetPrice" DOUBLE PRECISION,
    "estimatedDailyOrders" INTEGER,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "supplierType" "SupplierType" NOT NULL DEFAULT 'CJ',
    "supplierProductId" TEXT,
    "suggestedSku" TEXT,
    "quotedCost" DOUBLE PRECISION,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "SourcingRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Order_shopifyOrderId_key" ON "Order"("shopifyOrderId");

-- CreateIndex
CREATE INDEX "Order_status_idx" ON "Order"("status");

-- CreateIndex
CREATE INDEX "Order_holdExpiresAt_idx" ON "Order"("holdExpiresAt");

-- CreateIndex
CREATE INDEX "Order_shopifyOrderId_idx" ON "Order"("shopifyOrderId");

-- CreateIndex
CREATE INDEX "OrderItem_orderId_idx" ON "OrderItem"("orderId");

-- CreateIndex
CREATE INDEX "OrderItem_storeSku_idx" ON "OrderItem"("storeSku");

-- CreateIndex
CREATE UNIQUE INDEX "SkuMapping_storeSku_key" ON "SkuMapping"("storeSku");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_shopifyVariantId_key" ON "ProductVariant"("shopifyVariantId");

-- CreateIndex
CREATE INDEX "Fulfillment_orderId_idx" ON "Fulfillment"("orderId");

-- CreateIndex
CREATE INDEX "Fulfillment_trackingNumber_idx" ON "Fulfillment"("trackingNumber");

-- CreateIndex
CREATE INDEX "BillingTransaction_orderId_idx" ON "BillingTransaction"("orderId");

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_skuMappingId_fkey" FOREIGN KEY ("skuMappingId") REFERENCES "SkuMapping"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_skuMappingId_fkey" FOREIGN KEY ("skuMappingId") REFERENCES "SkuMapping"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fulfillment" ADD CONSTRAINT "Fulfillment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillingTransaction" ADD CONSTRAINT "BillingTransaction_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "AdminUser" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'operator',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "AdminUser_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AdminUser_email_key" ON "AdminUser"("email");

-- CreateIndex
CREATE INDEX "AdminUser_email_idx" ON "AdminUser"("email");

-- ============================================================
-- 20261005085140_add_admin_2fa_settings
-- ============================================================
-- AlterTable
ALTER TABLE "AdminUser" ADD COLUMN     "totpEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "totpSecret" TEXT;

-- CreateTable
CREATE TABLE "AppSetting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("key")
);

-- ============================================================
-- 20261008011500_add_coupon_review
-- ============================================================
-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Coupon" (
    "id" TEXT NOT NULL,
    "title" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Coupon_pkey" PRIMARY KEY ("id")
);

-- ============================================================
-- 20261008084049_add_admin_avatar
-- ============================================================
-- AlterTable
ALTER TABLE "AdminUser" ADD COLUMN     "avatarUrl" TEXT;
