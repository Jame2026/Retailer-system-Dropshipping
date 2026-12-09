-- Storefront orders are created unpaid and must not reach the fulfilment pipeline
-- until a verified payment moves them to PENDING_HOLD.
ALTER TYPE "OrderStatus" ADD VALUE 'PENDING_PAYMENT';

-- Amount actually confirmed as paid, in integer cents, written only by the payment
-- gate (markOrderPaid) after it checks the amount and currency against the order.
ALTER TABLE "Order" ADD COLUMN "paidAmountCents" INTEGER;
ALTER TABLE "Order" ADD COLUMN "paidAt" TIMESTAMP(3);

CREATE INDEX "Order_financialStatus_idx" ON "Order"("financialStatus");
