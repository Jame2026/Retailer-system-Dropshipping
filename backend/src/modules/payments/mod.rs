//! Billing and payment transactions — not ported yet.
//!
//! Target behavior: `server/jobs/retryBilling.job.ts` and the
//! `BillingTransaction` model in `server/prisma/schema.prisma`. Retries must be
//! idempotent and claim rows atomically (`FOR UPDATE SKIP LOCKED`) so multiple
//! instances cannot double-charge.
