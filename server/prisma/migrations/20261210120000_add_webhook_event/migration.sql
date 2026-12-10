-- Every supplier webhook is recorded once. A repeat (CJ retries after a timeout) is
-- recognised by (provider, eventId) and ignored instead of being processed twice.
CREATE TABLE "WebhookEvent" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "WebhookEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WebhookEvent_provider_eventId_key" ON "WebhookEvent"("provider", "eventId");

CREATE INDEX "WebhookEvent_receivedAt_idx" ON "WebhookEvent"("receivedAt");