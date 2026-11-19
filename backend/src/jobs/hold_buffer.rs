//! Port of `server/jobs/holdBuffer.worker.ts` (every 2 minutes).

use std::time::Duration;

use tokio::time::{interval_at, Instant, MissedTickBehavior};

use crate::modules::orders::dispatcher;
use crate::modules::AppState;

const PERIOD: Duration = Duration::from_secs(2 * 60);

pub async fn run(state: AppState) {
    if state.pg.is_none() {
        tracing::warn!("holdBuffer worker disabled: no database configured");
        return;
    }

    tracing::info!("Scheduled holdBuffer.worker (every 2 mins)");

    // node-cron fires at the next boundary, not immediately.
    let mut ticker = interval_at(Instant::now() + PERIOD, PERIOD);
    ticker.set_missed_tick_behavior(MissedTickBehavior::Delay);

    loop {
        ticker.tick().await;

        match dispatcher::release_expired_holds(&state).await {
            Ok(released) => {
                if released == 0 {
                    tracing::debug!("No expired hold orders pending release");
                } else {
                    tracing::info!(released, "Released buffered orders to supplier");
                }
            }
            Err(error) => tracing::error!(error = %error, "Cron error in holdBuffer.worker"),
        }
    }
}
