//! Port of `server/integrations/cj/cj.limiter.ts`.
//!
//! Serializes callers and keeps at least 1050ms between outgoing requests to
//! respect CJ's 1 QPS limit.

use std::time::{Duration, Instant};

use tokio::sync::Mutex;

pub struct CjRateLimiter {
    min_interval: Duration,
    state: Mutex<Instant>,
}

impl CjRateLimiter {
    pub fn new(min_interval_ms: u64) -> Self {
        Self {
            min_interval: Duration::from_millis(min_interval_ms),
            // Far enough in the past that the first call never waits.
            state: Mutex::new(Instant::now() - Duration::from_secs(3600)),
        }
    }

    pub async fn wait(&self) {
        let mut last = self.state.lock().await;
        let elapsed = last.elapsed();
        if elapsed < self.min_interval {
            tokio::time::sleep(self.min_interval - elapsed).await;
        }
        *last = Instant::now();
    }
}

impl Default for CjRateLimiter {
    fn default() -> Self {
        Self::new(1050)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn enforces_minimum_spacing() {
        let limiter = CjRateLimiter::new(50);
        limiter.wait().await;

        let start = Instant::now();
        limiter.wait().await;
        assert!(start.elapsed() >= Duration::from_millis(45));
    }
}
