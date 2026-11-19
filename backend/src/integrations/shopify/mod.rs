//! Shopify client — not ported yet.
//!
//! Orders currently enter through the inbound webhook shape handled by
//! `server/controllers/webhook.controller.ts` and are normalized in
//! `server/services/order.ingest.ts`. Preserve the field mapping
//! (`shopifyOrderId` → `externalOrderId`, etc.) exactly when implementing.
//!
//! Use `reqwest` with explicit connect/read timeouts and `hmac` + `sha2` for
//! webhook signature verification (constant-time compare via `subtle`).
