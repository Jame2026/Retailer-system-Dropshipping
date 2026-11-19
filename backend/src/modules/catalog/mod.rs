//! Storefront catalog, pricing rules and SKU mappings.
//! Ported from `server/controllers/catalog.controller.ts` and
//! `server/services/{catalog,pricing,mapping}.service.ts`.

pub mod routes;
pub mod service;

pub use routes::router;
