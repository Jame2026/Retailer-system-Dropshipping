//! Port of `server/middleware/rateLimit.ts`.
//!
//! `express-rate-limit` is a fixed-window counter, so this is too. The Node
//! middleware reads limits from `settingsService` on every request; handlers
//! here do the same by calling `peek`/`record` with the current window.

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use crate::error::ApiError;

#[derive(Debug, Clone, Copy)]
struct Bucket {
    window_start: Instant,
    count: u32,
}

#[derive(Debug, Default)]
pub struct RateLimiter {
    buckets: Mutex<HashMap<String, Bucket>>,
}

/// Identical wording to the Node handler.
pub fn too_many_requests(window_sec: u64) -> ApiError {
    let minutes = window_sec.div_ceil(60).max(1);
    let suffix = if minutes == 1 { "" } else { "s" };
    ApiError::TooManyRequests(format!(
        "Too many requests. Please try again in about {minutes} minute{suffix}."
    ))
}

impl RateLimiter {
    pub fn new() -> Self {
        Self::default()
    }

    fn with_bucket<T>(
        &self,
        name: &str,
        key: &str,
        window: Duration,
        action: impl FnOnce(&mut Bucket) -> T,
    ) -> T {
        let full_key = format!("{name}|{key}");
        let mut buckets = self.buckets.lock().expect("rate limiter lock poisoned");

        let bucket = buckets.entry(full_key).or_insert(Bucket {
            window_start: Instant::now(),
            count: 0,
        });

        if bucket.window_start.elapsed() >= window {
            *bucket = Bucket {
                window_start: Instant::now(),
                count: 0,
            };
        }

        action(bucket)
    }

    /// Returns 429 when the window is already exhausted, without counting.
    pub fn peek(&self, name: &str, key: &str, window: Duration, max: u32) -> Result<(), ApiError> {
        let count = self.with_bucket(name, key, window, |bucket| bucket.count);
        if count >= max {
            Err(too_many_requests(window.as_secs()))
        } else {
            Ok(())
        }
    }

    pub fn record(&self, name: &str, key: &str, window: Duration) {
        self.with_bucket(name, key, window, |bucket| bucket.count += 1);
    }

    /// Refunds one hit after a successful request, matching
    /// `skipSuccessfulRequests` in the Node limiters.
    pub fn refund(&self, name: &str, key: &str) {
        let full_key = format!("{name}|{key}");
        let mut buckets = self.buckets.lock().expect("rate limiter lock poisoned");
        if let Some(bucket) = buckets.get_mut(&full_key) {
            bucket.count = bucket.count.saturating_sub(1);
        }
    }

    /// For limiters that count every request (the `/api` limiter).
    pub fn check_and_record(
        &self,
        name: &str,
        key: &str,
        window: Duration,
        max: u32,
    ) -> Result<(), ApiError> {
        self.peek(name, key, window, max)?;
        self.record(name, key, window);
        Ok(())
    }

    pub fn reset(&self) {
        self.buckets
            .lock()
            .expect("rate limiter lock poisoned")
            .clear();
    }
}

/// Login limiter key: `ip|email`, mirroring `keySuffix` in the Node middleware.
pub fn login_key(ip: &str, email: &str) -> String {
    format!("{ip}|{}", email.to_lowercase())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_after_max_in_window() {
        let limiter = RateLimiter::new();
        let window = Duration::from_secs(900);

        for _ in 0..8 {
            assert!(limiter
                .check_and_record("login", "ip|a@b.c", window, 8)
                .is_ok());
        }

        let err = limiter
            .check_and_record("login", "ip|a@b.c", window, 8)
            .unwrap_err();
        assert!(err.to_string().contains("about 15 minutes"));
    }

    #[test]
    fn separate_keys_do_not_share_buckets() {
        let limiter = RateLimiter::new();
        let window = Duration::from_secs(60);

        assert!(limiter.check_and_record("api", "a", window, 1).is_ok());
        assert!(limiter.check_and_record("api", "b", window, 1).is_ok());
        assert!(limiter.check_and_record("api", "a", window, 1).is_err());
    }

    #[test]
    fn peek_does_not_increment() {
        let limiter = RateLimiter::new();
        let window = Duration::from_secs(60);

        assert!(limiter.peek("otp", "ip", window, 1).is_ok());
        assert!(limiter.peek("otp", "ip", window, 1).is_ok());
        limiter.record("otp", "ip", window);
        assert!(limiter.peek("otp", "ip", window, 1).is_err());
    }

    #[test]
    fn refund_frees_a_hit() {
        let limiter = RateLimiter::new();
        let window = Duration::from_secs(60);

        limiter
            .check_and_record("login", "ip|a", window, 1)
            .unwrap();
        assert!(limiter
            .check_and_record("login", "ip|a", window, 1)
            .is_err());
        limiter.refund("login", "ip|a");
        assert!(limiter.check_and_record("login", "ip|a", window, 1).is_ok());
    }

    #[test]
    fn login_key_is_lowercased_email() {
        assert_eq!(
            login_key("127.0.0.1", "Admin@Example.COM"),
            "127.0.0.1|admin@example.com"
        );
    }
}
