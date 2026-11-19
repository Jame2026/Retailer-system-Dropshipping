use std::path::PathBuf;
use std::sync::Arc;

use sqlx::SqlitePool;
use tokio::sync::Mutex;

/// Shared state for the memory module.
///
/// `write_lock` serializes file+index mutations: every write touches the
/// filesystem and SQLite, and a crash between the two is only safe when writes
/// cannot interleave.
#[derive(Clone)]
pub struct MemoryState {
    pub pool: SqlitePool,
    pub root: PathBuf,
    pub admin_token: Option<String>,
    pub write_lock: Arc<Mutex<()>>,
}
