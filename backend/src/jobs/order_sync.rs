//! Periodic order status sync — not implemented.
//!
//! Target behavior: `server/jobs/trackingSync.job.ts` plus the hold-buffer
//! release loop in `server/jobs/holdBuffer.worker.ts`. Claims due orders with
//! `FOR UPDATE SKIP LOCKED`, transitions them idempotently, and respects the
//! configured 6-hour `HOLD_BUFFER_HOURS` before dispatch.
