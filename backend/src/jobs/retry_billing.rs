//! Port of `server/jobs/retryBilling.job.ts` (hourly, `retryCount < 5`).

use std::time::Duration;

use tokio::time::{interval_at, Instant, MissedTickBehavior};

use crate::modules::orders::dispatcher;
use crate::modules::AppState;

const PERIOD: Duration = Duration::from_secs(60 * 60);

pub async fn run(state: AppState) {
    if state.pg.is_none() {
        tracing::warn!("retryBilling worker disabled: no database configured");
        return;
    }

    tracing::info!("Scheduled retryBilling.job (every hour)");

    let mut ticker = interval_at(Instant::now() + PERIOD, PERIOD);
    ticker.set_missed_tick_behavior(MissedTickBehavior::Delay);

    loop {
        ticker.tick().await;
        tracing::info!("Executing failed billing retry job...");

        match dispatcher::retry_failed_billing(&state).await {
            Ok(attempted) => {
                if attempted == 0 {
                    tracing::debug!("No orders currently stuck in FAILED_BILLING");
                } else {
                    tracing::info!(attempted, "Retry billing cycle finished");
                }
            }
            Err(error) => tracing::error!(error = %error, "Cron error in retryBilling.job"),
        }
    }
}
