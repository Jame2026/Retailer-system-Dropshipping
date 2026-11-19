//! Port of `server/config/constants.ts`.

pub const HOLD_BUFFER_HOURS: f64 = 6.0;
pub const DEFAULT_MARKUP_MULTIPLIER: f64 = 2.5;
pub const DEFAULT_SHIPPING_BUFFER_USD: f64 = 3.0;
pub const DEFAULT_PAGE_LIMIT: i64 = 50;
pub const MAX_RETRY_ATTEMPTS: i32 = 5;
pub const RETRY_BACKOFF_MINUTES: i64 = 15;

pub const SUPPORTED_SUPPLIERS: [&str; 2] = ["CJ", "ZENDROP"];

pub const SUPPLIER_PRIORITY_PRIMARY: i32 = 1;
pub const SUPPLIER_PRIORITY_BACKUP: i32 = 2;
