//! External system clients — not ported yet.
//!
//! Each integration must own its HTTP client, timeouts, retry policy and
//! credential loading. Never leak provider error bodies to API clients; log them
//! and return the project error envelope instead.

pub mod shopify;
pub mod suppliers;
pub mod woocommerce;
