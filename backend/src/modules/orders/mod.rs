//! Orders lifecycle.
//!
//! Ported: `order.service.ts`, `order.ingest.ts`, `order.dispatcher.ts`,
//! `fulfillment.service.ts`, the `/api/orders` HTTP surface and the CJ webhook.
//!
//! Contract to preserve:
//! * `GET /api/orders` pagination is 1-based `page`, `limit` default 50.
//! * Status enum casing matches Prisma (`PENDING_HOLD`, `MANUAL_REVIEW`, ...).
//! * The 6-hour hold buffer (`HOLD_BUFFER_HOURS`) gates dispatch to suppliers.
//! * `POST /webhooks/cj` (and `/webhooks/cj/cj`) must keep answering the
//!   registration ping with 200 within 3 seconds.

pub mod dispatcher;
pub mod fulfillment;
pub mod helpers;
pub mod ingest;
pub mod routes;
pub mod service;
pub mod webhook;

pub use routes::router;
