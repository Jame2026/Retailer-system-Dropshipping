//! Product catalog, pricing rules and reviews.
//!
//! Ported: `pricing.service.ts` (pure calculation, no I/O).
//! Remaining: `catalog.service.ts` (CJ-backed storefront listing) and
//! `review.service.ts`, which need the CJ client from `integrations::suppliers`.

pub mod pricing;
