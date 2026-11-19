//! Background jobs, ported from `server/worker.ts`.
//!
//! The Node worker runs three loops: hold-buffer release (2 min), tracking sync
//! (15 min) and billing retry (hourly). In Rust they run as Tokio interval tasks
//! inside the API process, so the old separate worker process is no longer needed.

use crate::modules::AppState;

pub mod hold_buffer;
pub mod retry_billing;
pub mod tracking_sync;

/// Spawns every background loop. Called once after the router is built.
pub fn spawn(state: AppState) {
    tokio::spawn(hold_buffer::run(state.clone()));
    tokio::spawn(tracking_sync::run(state.clone()));
    tokio::spawn(retry_billing::run(state));
}
