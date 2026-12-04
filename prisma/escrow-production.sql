-- Additive rollout for the existing database (this repository has no migration baseline).
-- Run through npm run payments:migrate. It wraps this file in a transaction.
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "fulfilledAt" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "deliveryPaystackAccessCode" TEXT;
ALTER TABLE "BookingInvoice" ADD COLUMN IF NOT EXISTS "paystackAccessCode" TEXT;
ALTER TABLE "ShippingInvoice" ADD COLUMN IF NOT EXISTS "paystackAccessCode" TEXT;
ALTER TABLE "PayoutRequest" ADD COLUMN IF NOT EXISTS "transferReference" TEXT;
ALTER TABLE "PayoutRequest" ADD COLUMN IF NOT EXISTS "idempotencyKey" TEXT;
ALTER TABLE "PayoutRequest" ADD COLUMN IF NOT EXISTS "recipientCode" TEXT;
ALTER TABLE "PayoutRequest" ADD COLUMN IF NOT EXISTS "fee" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PayoutRequest" ADD COLUMN IF NOT EXISTS "submittedAt" TIMESTAMP(3);
CREATE UNIQUE INDEX IF NOT EXISTS "PayoutRequest_transferReference_key" ON "PayoutRequest"("transferReference");
CREATE UNIQUE INDEX IF NOT EXISTS "PayoutRequest_idempotencyKey_key" ON "PayoutRequest"("idempotencyKey");
CREATE TABLE IF NOT EXISTS "PaymentRefund" (
  "id" TEXT PRIMARY KEY,
  "paymentReference" TEXT NOT NULL,
  "orderId" TEXT,
  "bookingId" TEXT,
  "amount" DOUBLE PRECISION NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "gatewayId" TEXT,
  "failureReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "PaymentRefund_paymentReference_key" ON "PaymentRefund"("paymentReference");
CREATE UNIQUE INDEX IF NOT EXISTS "PaymentRefund_gatewayId_key" ON "PaymentRefund"("gatewayId");
CREATE INDEX IF NOT EXISTS "PaymentRefund_orderId_idx" ON "PaymentRefund"("orderId");
CREATE INDEX IF NOT EXISTS "PaymentRefund_bookingId_idx" ON "PaymentRefund"("bookingId");
