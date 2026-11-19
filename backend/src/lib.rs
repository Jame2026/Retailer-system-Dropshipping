use std::sync::atomic::AtomicBool;

/// Set once at boot from `NODE_ENV`. Used by the error layer to decide whether
/// a 5xx message may be shown to the client, matching the Node handler.
pub static IS_PRODUCTION: AtomicBool = AtomicBool::new(false);

pub mod config;
pub mod database;
pub mod error;
pub mod integrations;
pub mod jobs;
pub mod json;
pub mod middleware;
pub mod modules;
pub mod types;
pub mod utils;
pub mod validators;
