//! Supplier management and sourcing.
//!
//! Ported: `mapping.service.ts` (SKU → supplier routing, pricing overlay).
//! Remaining: `sourcing.controller.ts` and `integrations/cj/*`, which own the
//! CJ rate limiter and token refresh.

pub mod mapping;
