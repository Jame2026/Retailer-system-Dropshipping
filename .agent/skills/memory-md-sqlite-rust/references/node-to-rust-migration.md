# Migrating this repo's Node API to Rust

Applies when converting the Express backend in `server/` to a Rust service, or when adding
the memory API as a Rust service instead of another Node module.

## 1. Inventory before writing Rust

Run these first; the answers define the contract you must preserve.

```bash
ls server/routes/api server/routes/webhooks
grep -rn "router\.\(get\|post\|put\|patch\|delete\)" server/routes
grep -rn "status(.*).json" server/controllers | head -50
grep -rn "process.env\." server/config server/integrations | head -50
```

Known contract points in this repo:

| Concern | Current behavior | Rust target |
| :--- | :--- | :--- |
| Port | `4000` (`PORT`) | same |
| Success body | `{ "success": true, "data": ... }` | same |
| Error body | `{ "success": false, "error": string, "details"?: [...] }` | same |
| Unknown route | 404 `Route not found: <METHOD> <url>` | same text |
| Health | `{ status, timestamp, service }` (`server/routes/index.ts`) | same keys |
| Admin auth | JWT bearer, claims `{ adminId, email, role, purpose }`, `purpose === "access"` | `jsonwebtoken` crate, identical claims |
| Rate limits | `/api` 600/15m, login 8/15m, OTP 6/15m, env-overridable | `tower_governor` + same env names |
| JSON limit | 1 MB | `RequestBodyLimitLayer` |
| Webhooks | `POST /webhooks/cj` and `/webhooks/cj/cj`; reads `sign` header, logs it | preserve route + headers; see parity risk below |
| Data store | Prisma → PostgreSQL (`DATABASE_URL`, `DIRECT_URL`) | `sqlx` (Postgres) against the same schema |
| Cache | `ioredis` | `redis` crate or keep Redis out initially |
| Logs | pino structured JSON | `tracing` + `tracing-subscriber` |

Routes to port (from `server/routes/index.ts`):

```
/api/auth        /api/orders      /api/catalog    /api/sourcing
/api/shipping    /api/coupons     /api/reviews
/webhooks/cj     /health
```

Services/jobs (port these after HTTP parity): `pricing.service.ts`, `coupon.service.ts`,
`order.ingest.ts`, `order.dispatcher.ts`, `fulfillment.service.ts`, `mapping.service.ts`,
`addressNormalizer.ts`, `totp.ts`, `jobs/holdBuffer.worker.ts`, `jobs/retryBilling.job.ts`,
`jobs/trackingSync.job.ts`, `integrations/cj/*`.

## 2. Crate mapping

| Node package | Rust crate / approach |
| :--- | :--- |
| `express` | `axum` (Router, extractors) |
| `cors` | `tower-http::cors::CorsLayer` |
| `express-rate-limit` | `tower_governor` |
| `zod` | `serde` + `validator`/`garde`, or explicit validation |
| `dotenv` | `dotenvy` |
| `pino`, `pino-pretty` | `tracing`, `tracing-subscriber`, `tracing-appender` |
| `jsonwebtoken` | `jsonwebtoken` |
| `bcryptjs` | `argon2` (preferred) or `bcrypt` |
| `@prisma/client` | `sqlx` (compile-checked queries) or `sea-orm` |
| `axios` | `reqwest` |
| `ioredis` | `redis` (tokio) |
| `node-cron` | `tokio-cron-scheduler`, or `tokio::time::interval` |
| `supertest` + `tsx --test` | `#[tokio::test]` + `tower::ServiceExt::oneshot`; `reqwest` for live tests |
| Webhook `sign` header | `hmac` + `sha2` + constant-time compare (`subtle`) |

Axum equivalents for the existing middleware chain:

```rust
let app = Router::new()
    .merge(routes::api())
    .layer(CorsLayer::permissive())
    .layer(TraceLayer::new_for_http())
    .layer(RequestBodyLimitLayer::new(1024 * 1024))
    .layer(GovernorLayer { config: rate_limit_config })
    .fallback(not_found)
    .with_state(state);
```

`not_found` reproduces Express's message: `Route not found: {method} {uri}`.

## 3. Database strategy

- Keep PostgreSQL. Reuse the Prisma schema as the source of truth during the transition.
- Generate an initial SQL migration from Prisma instead of hand-writing DDL:
  ```bash
  cd server
  npx prisma migrate diff \
    --from-empty \
    --to-schema-datamodel prisma/schema.prisma \
    --script > ../dropshipping-api/migrations/0001_init.sql
  ```
- Either keep Prisma as the migration owner until cutover, or adopt `sqlx-cli`
  (`sqlx migrate add`, `sqlx migrate run`) after freezing the schema.
- Never run Prisma and sqlx migrations independently against the same database; pick one
  owner per environment.
- Use `sqlx::query!`/`query_as!` only when `DATABASE_URL` is available at build time;
  otherwise use runtime `query`/`query_as` and keep row structs explicit.
- Map Prisma enums to Rust enums with `#[derive(sqlx::Type)]` +
  `#[sqlx(type_name = "OrderStatus", rename_all = "SCREAMING_SNAKE_CASE")]`.

## 4. Phased migration plan

**Phase 0 — Contract capture**

- Turn `server/docs/api-spec.yaml` into executable tests against the running Node server.
- Record real responses for: login → verify-otp → authenticated call, order list/detail,
  catalog list, webhook registration ping, 404, malformed JSON, rate-limit 429.
- These fixtures are the acceptance suite for Rust. They must pass unchanged.

**Phase 1 — Pure logic (no HTTP)**

Port and unit-test, comparing outputs with the TypeScript tests:

- `pricing.service.ts` formulas and override resolution
- `addressNormalizer.ts`
- `totp.ts` (RFC 6238) against `server/tests/totp.test.ts` vectors
- coupon validation math

No server changes yet. This is the cheapest place to catch semantic drift.

**Phase 2 — Read-only endpoints**

- `/health`, `GET /api/catalog*`, `GET /api/reviews`, `GET /api/shipping*`.
- Implement the shared error envelope and 404 fallback first.
- Run contract tests against both servers on different ports; diff JSON.

**Phase 3 — Auth**

- `POST /api/auth/login`, `/verify-otp`, `/2fa/*`, `/me`, `/google`, `/change-password`,
  `/settings`, avatar routes.
- Use the same JWT secret and claim shape; issue tokens Node-verifiable and vice versa
  during dual-run.
- Password hashes: if the DB contains bcrypt hashes, support bcrypt verification at minimum;
  migrate to Argon2 lazily on next login if desired.
- Google token verification: `jsonwebtoken` + JWKS fetch (`reqwest`) with cached keys.

**Phase 4 — Writes, webhooks, supplier integration**

- `POST /api/orders/*`, `POST /api/sourcing/*`, `PATCH /api/orders/{id}/address`.
- `POST /webhooks/cj` — preserve both route aliases and the 200 fast-ack behavior for
  registration pings (`messageId === "wallet-registration-check"` / `openId` without `type`).
- CJ client: rate limiting, token refresh, retries. Keep timeouts identical; log request ids.
- **Parity risk:** the Node controller currently reads the `sign` header but does not
  cryptographically verify it. Do not silently "upgrade" verification during a behavior-preserving
  port — that would break live webhooks. Port as-is, then add verification behind a config flag
  in a separate change, and log rejected signatures before enforcing.

**Phase 5 — Workers**

- `holdBuffer.worker.ts` → `tokio::time::interval` loop with the same 6-hour buffer and
  idempotent status transitions.
- `retryBilling.job.ts`, `trackingSync.job.ts` → interval tasks with jitter, a DB-backed
  claim/lock (e.g. `FOR UPDATE SKIP LOCKED`) so two instances cannot double-process.
- Log a startup line with the interval and next run, as the Node worker does.

**Phase 6 — Cutover**

- Run Rust on `:4001`, Node on `:4000`; mirror reads, keep writes on Node.
- Shadow-compare responses (status + body) for a fixed window; alert on drift.
- Move write traffic behind a reverse proxy; keep Node warm for rollback.
- Only after a stable window: remove Node start scripts, update `package.json` root scripts,
  and point the client at the Rust port.

## 5. Behavior parity checklist

- [ ] Status codes match for success, validation (400), auth (401), forbidden (403), 404, 429, 500.
- [ ] Error envelope keys and `details` array shape match exactly.
- [ ] Timestamps are RFC 3339/ISO 8601 with the same precision and UTC `Z` suffix.
- [ ] Pagination semantics match (`page` is 1-based in this repo; `limit` default 50).
- [ ] Enum casing matches the Prisma enums (e.g. `PENDING_HOLD`, not `PendingHold`).
- [ ] Money math: no floats where the Node code uses decimals; use `rust_decimal` and match
      rounding, not `f64`.
- [ ] JWT accepted both ways during dual-run (same secret, algorithm, `purpose` check).
- [ ] Rate-limit windows and keys (IP+email for login, IP for OTP/API) match.
- [ ] CORS behavior matches (`cors()` default allows any origin, no credentials).
- [ ] Webhook registration ping answers 200 quickly and does not write rows.
- [ ] Graceful shutdown closes the listener and the DB pool on SIGTERM/SIGINT.

## 6. Testing strategy

- **Unit**: pure functions and formula parity, table-driven against fixtures taken from Node.
- **Handler**: `tower::ServiceExt::oneshot` with a `sqlx::SqlitePool` (for memory) or a
  Postgres test database; assert status + exact JSON.
- **Contract**: replay recorded Node responses against Rust, including error cases.
- **Live smoke**: `reqwest` against a spawned server on an ephemeral port.
- **Load**: `oha`/`k6` for the hot read paths before cutover; compare p95 with Node.
- **Migration**: run `sqlx migrate run` on a dump of the Prisma database, then the Node test
  suite against it, proving the schema is compatible.

## 7. Gotchas specific to this repo

- The root `package.json` orchestrates four processes (`db`, `server`, `client`, `worker`).
  A Rust port needs the root scripts updated (or a `concurrently` entry) or the dev flow breaks.
- `.env` names must not change during the port; the client only talks to the HTTP API, but
  scripts (`scripts/check-auth-flows.mjs`, `server/scripts/*.mjs`) hit `:4000` directly.
- `src` imports in TypeScript use `.js` extensions under NodeNext; Rust has no equivalent, so
  do not transliterate module structure blindly.
- `server/utils/memoryCache.ts` is an in-process TTL cache; in Rust use a crate
  (`moka`) or a `Mutex<HashMap<.., (Instant, Value)>>` with the same TTL keys. Do not share
  this with the Markdown+SQLite memory system: that is durable memory, this is a query cache.
- Keep the memory service (`/api/memory`) separate from business data. It writes files; the
  retail database stays in PostgreSQL. Do not put memory blobs in Prisma tables.

## 8. Anti-patterns

- Big-bang rewrite: porting all routes before any contract test exists.
- Changing the envelope or status codes "because Rust is cleaner" — the client and scripts break.
- Two migration owners on one database.
- Porting the CJ integration with different retry/timeout behavior, causing duplicate supplier orders.
- Adding webhook signature enforcement in the same change as the language port.
- Rewriting workers as unbounded `loop { ... }` without jitter, idempotency, or multi-instance locks.
