//! Ports of `server/validators/*.ts`.
//!
//! zod shapes are expressed as `serde` structs for parsing plus an explicit
//! `validate()` for constraints, so error messages match the Node server.

pub mod auth;
pub mod catalog;
pub mod common;
pub mod order;
pub mod shipping;
