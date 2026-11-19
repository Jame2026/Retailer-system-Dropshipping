//! Periodic supplier stock refresh — not implemented.
//!
//! Intended shape: `tokio::time::interval` with jitter, batching supplier SKUs,
//! and upserting availability. It must tolerate supplier rate limits and never
//! mark stock zero on a transient error.
