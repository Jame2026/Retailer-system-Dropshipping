//! Port of `server/utils/memoryCache.ts`.
//!
//! In-process TTL cache with single-flight de-duplication: concurrent callers
//! for the same key wait for one fetch instead of stampeding the supplier API.
//! This is a query cache only — it is not the durable Markdown memory store.

use std::any::Any;
use std::collections::HashMap;
use std::sync::{Arc, Mutex as StdMutex};
use std::time::{Duration, Instant};

use tokio::sync::Mutex as AsyncMutex;

struct Entry {
    value: Arc<dyn Any + Send + Sync>,
    expires_at: Instant,
}

#[derive(Default)]
pub struct MemoryCache {
    entries: StdMutex<HashMap<String, Entry>>,
    key_locks: StdMutex<HashMap<String, Arc<AsyncMutex<()>>>>,
}

impl MemoryCache {
    pub fn new() -> Self {
        Self::default()
    }

    fn get<T: Clone + Send + Sync + 'static>(&self, key: &str) -> Option<T> {
        let mut entries = self.entries.lock().expect("cache mutex poisoned");
        let entry = entries.get(key)?;

        if Instant::now() > entry.expires_at {
            entries.remove(key);
            return None;
        }

        entry.value.downcast_ref::<T>().cloned()
    }

    pub fn set<T: Clone + Send + Sync + 'static>(&self, key: &str, value: T, ttl: Duration) {
        if ttl.is_zero() {
            return;
        }
        self.entries.lock().expect("cache mutex poisoned").insert(
            key.to_string(),
            Entry {
                value: Arc::new(value),
                expires_at: Instant::now() + ttl,
            },
        );
    }

    pub fn has(&self, key: &str) -> bool {
        let mut entries = self.entries.lock().expect("cache mutex poisoned");
        match entries.get(key) {
            None => false,
            Some(entry) if Instant::now() > entry.expires_at => {
                entries.remove(key);
                false
            }
            Some(_) => true,
        }
    }

    pub fn delete(&self, key: &str) -> bool {
        self.entries
            .lock()
            .expect("cache mutex poisoned")
            .remove(key)
            .is_some()
    }

    pub fn clear(&self) {
        self.entries.lock().expect("cache mutex poisoned").clear();
        self.key_locks.lock().expect("cache mutex poisoned").clear();
    }

    fn key_lock(&self, key: &str) -> Arc<AsyncMutex<()>> {
        let mut locks = self.key_locks.lock().expect("cache mutex poisoned");
        locks
            .entry(key.to_string())
            .or_insert_with(|| Arc::new(AsyncMutex::new(())))
            .clone()
    }

    /// Returns the cached value, or runs `fetcher` once for concurrent callers.
    pub async fn fetch_or_dedupe<T, F, Fut, E>(
        &self,
        key: &str,
        ttl: Duration,
        fetcher: F,
    ) -> Result<T, E>
    where
        T: Clone + Send + Sync + 'static,
        F: FnOnce() -> Fut,
        Fut: std::future::Future<Output = Result<T, E>>,
    {
        if let Some(cached) = self.get::<T>(key) {
            return Ok(cached);
        }

        // Serialize same-key callers; whoever loses the race re-reads the cache.
        let lock = self.key_lock(key);
        let _guard = lock.lock().await;

        if let Some(cached) = self.get::<T>(key) {
            return Ok(cached);
        }

        let value = fetcher().await?;
        self.set(key, value.clone(), ttl);
        Ok(value)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};

    #[tokio::test]
    async fn caches_within_ttl_and_expires_after() {
        let cache = MemoryCache::new();
        let calls = Arc::new(AtomicUsize::new(0));

        for _ in 0..3 {
            let calls = calls.clone();
            let value: i32 = cache
                .fetch_or_dedupe("k", Duration::from_millis(50), || async move {
                    calls.fetch_add(1, Ordering::SeqCst);
                    Ok::<i32, ()>(41)
                })
                .await
                .unwrap();
            assert_eq!(value, 41);
        }
        assert_eq!(calls.load(Ordering::SeqCst), 1);

        tokio::time::sleep(Duration::from_millis(70)).await;
        assert!(!cache.has("k"));
    }

    #[tokio::test]
    async fn concurrent_callers_share_one_fetch() {
        let cache = Arc::new(MemoryCache::new());
        let calls = Arc::new(AtomicUsize::new(0));

        let mut handles = Vec::new();
        for _ in 0..8 {
            let cache = cache.clone();
            let calls = calls.clone();
            handles.push(tokio::spawn(async move {
                cache
                    .fetch_or_dedupe("same", Duration::from_secs(5), || async move {
                        calls.fetch_add(1, Ordering::SeqCst);
                        tokio::time::sleep(Duration::from_millis(20)).await;
                        Ok::<u32, ()>(7)
                    })
                    .await
                    .unwrap()
            }));
        }

        for handle in handles {
            assert_eq!(handle.await.unwrap(), 7);
        }
        assert_eq!(calls.load(Ordering::SeqCst), 1);
    }

    #[test]
    fn set_get_delete() {
        let cache = MemoryCache::new();
        cache.set("a", String::from("x"), Duration::from_secs(5));
        assert_eq!(cache.get::<String>("a"), Some("x".to_string()));
        assert!(cache.delete("a"));
        assert!(!cache.has("a"));
    }

    #[test]
    fn zero_ttl_is_not_cached() {
        let cache = MemoryCache::new();
        cache.set("a", 1i32, Duration::ZERO);
        assert!(!cache.has("a"));
    }
}
