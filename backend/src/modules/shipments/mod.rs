//! Shipments and tracking — not ported yet.
//!
//! Target behavior: `server/controllers/shipping.controller.ts`,
//! `server/services/fulfillment.service.ts` and `server/jobs/trackingSync.job.ts`.
//! Tracking updates arrive through the CJ webhook (`LOGISTIC` events) and are
//! applied to `Fulfillment` rows; keep the webhook handler idempotent.
