//! Stock and availability tracking — not ported yet.
//!
//! No direct Node equivalent today: stock is fetched from suppliers via
//! `server/integrations/cj/cj.product.ts` and refreshed by the tracking/sync
//! jobs. When porting, keep supplier-side quantities as the source of truth and
//! never cache them without an expiry.
