//! Port of `server/jobs/trackingSync.job.ts` (every 15 minutes).

use std::time::Duration;

use tokio::time::{interval_at, Instant, MissedTickBehavior};

use crate::modules::orders::fulfillment;
use crate::modules::AppState;

const PERIOD: Duration = Duration::from_secs(15 * 60);

pub async fn run(state: AppState) {
    if state.pg.is_none() {
        tracing::warn!("trackingSync worker disabled: no database configured");
        return;
    }

    tracing::info!("Scheduled trackingSync.job (every 15 mins)");

    let mut ticker = interval_at(Instant::now() + PERIOD, PERIOD);
    ticker.set_missed_tick_behavior(MissedTickBehavior::Delay);

    loop {
        ticker.tick().await;
        tracing::info!("Executing tracking sync cron job...");

        match fulfillment::sync_pending_fulfillments(&state).await {
            Ok(synced) => tracing::info!(synced, "Tracking sync job cycle finished"),
            Err(error) => tracing::error!(error = %error, "Cron error in trackingSync.job"),
        }
    }
}
