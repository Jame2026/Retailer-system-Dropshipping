# Project Memory — Retailer Dropshipping Automation System

> **For AI assistants**: Read this file whenever you resume work on this repository or need to recall architecture, environment rules, active integrations, or past decisions. Do **not** store secrets, tokens, or passwords in this file—reference `server/.env` or `client/.env` variable names instead.

## 1. What This Project Is

Fullstack automated dropshipping platform with **CJ Dropshipping API 2.0** as the primary supplier and **Zendrop** as the backup supplier.

- **Storefront** (`client/src/pages/storefront/`): Public catalog (`/`, `/shop`), cart, saved items, and customer portal (`/user`, `/client`).
- **Admin Dashboard** (`client/src/pages/`): Protected by JWT + optional TOTP 2FA (`/admin/login`, `/admin`, `/admin/orders`, `/admin/catalog`, `/admin/pricing`, `/admin/shipping`, `/admin/sourcing`, `/admin/products`, `/admin/settings`, `/profile`).
- **Backend API** (`server/`): Express + TypeScript + Prisma + PostgreSQL (`4001`).
- **Background Worker** (`server/worker.ts`): `node-cron` jobs for the 6-hour order hold buffer, tracking sync, and failed-billing retries.

## 2. Runtime & Ports

| Service | Port | Entry / Command |
| :--- | :--- | :--- |
| Embedded PostgreSQL | `5434` | `npm run db:start --prefix server` (`server/scripts/devDatabase.mjs`, port from `PG_PORT`, data in `server/.pgdata/`) |
| Backend API Server | `4001` | `npm run dev --prefix server` (`server/server.ts`), health at `GET /health` |
| Storefront Website (Customer) | `5173` | `npm run dev:store --prefix client` (`VITE_APP_MODE=storefront`, routes `/`, `/shop`, `/user`, `/account/login`) |
| Admin Dashboard (Staff) | `5173` | `npm run dev:admin --prefix client` (`VITE_APP_MODE=admin`, routes `/admin/login`, `/login`, `/admin/*`, `/profile`) |
| Background Worker | — | `npm run worker --prefix server` (`server/worker.ts`) |
| **Docker stack (production-like)** | `db:5435`, `api:4100`, `web:8081` | `docker compose up -d --build` — see `DOCKER.md` |
| **All 5 Concurrently** | — | `npm run dev` (from repo root) |

## 3. Environment & Configuration

- **Server config** (`server/config/env.ts` validated by Zod from `server/.env`):
  - Database uses **flat variables**: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSLMODE`, `DB_MAX_OPEN_CONNS`, `DB_MAX_IDLE_CONNS`, `DB_CONN_MAX_LIFETIME`. `DATABASE_URL`/`DIRECT_URL` are derived from them (`config/env.ts` for the app, `prisma.config.ts` for the Prisma CLI); an explicit `DATABASE_URL` still wins for hosted poolers.
  - `CJ_API_KEY`, `CJ_BASE_URL` (`https://developers.cjdropshipping.com/api2.0/v1`), `CJ_API_EMAIL`.
  - `ZENDROP_API_KEY`, `ZENDROP_BASE_URL`.
  - `HOLD_BUFFER_HOURS` (default `6`), `DEFAULT_MARKUP_MULTIPLIER` (`2.5`), `DEFAULT_SHIPPING_BUFFER_USD` (`3.0`).
  - `AUTH_REQUIRE_OTP` (`true`), `OTP_*`, `RATE_LIMIT_*`.
  - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (optional Google Sign-In).
- **Client config** (`client/.env`):
  - `VITE_API_BASE_URL=http://localhost:4001`
  - `VITE_GOOGLE_CLIENT_ID` (must match `GOOGLE_CLIENT_ID` on server).

## 4. Key Architecture Map

### Backend (`server/`)
- `app.ts` / `server.ts`: Express setup, CORS, 1MB JSON limit, Prisma connect retry, pricing init, CJ token warmup.
- `routes/index.ts`: Mounts `/api/auth`, `/api/orders`, `/api/catalog`, `/api/sourcing`, `/api/shipping`, `/api/coupons`, `/api/reviews`, `/api/payments` (public config), `/api/admin/payments` (DS-37), `/webhooks/cj`, `/webhooks/stripe`, and `/health` (with `apiLimiter` on `/api`).
- `controllers/` -> `services/` -> `prisma/schema.prisma`:
  - Orders: `order.ingest.ts`, `order.dispatcher.ts`, `order.service.ts`, `mapping.service.ts`, `fulfillment.service.ts`.
  - Catalog & Pricing: `catalog.service.ts`, `pricing.service.ts`, `review.service.ts`, `coupon.service.ts`.
  - Auth & Settings: `services/auth/`, `utils/totp.ts`, `services/settings.service.ts` (`AppSetting` overrides `.env` dynamically).
  - Payments (DS-37): `paymentSettings.service.ts` + `.helpers.ts` (Stripe settings from `payment_settings`, `.env` as the per-field fallback), `utils/secretBox.ts` (AES-256-GCM, `PAYMENT_SETTINGS_ENCRYPTION_KEY`), `paymentRefund.service.ts`, `paymentAdmin.service.ts`/`.detail.ts`, `payment.chargeEvents.ts`, `auditLog.service.ts`.
- `jobs/`:
  - `holdBuffer.worker.ts` (every 2 mins): releases `PENDING_HOLD` orders where `holdExpiresAt <= now` and dispatches to supplier.
  - `trackingSync.job.ts` (every 15 mins): syncs pending fulfillments.
  - `retryBilling.job.ts` (every hour): retries `FAILED_BILLING` orders under `MAX_RETRY_ATTEMPTS`.
- `integrations/cj/`:
  - `cj.client.ts`: Token acquisition (`/authentication/getAccessToken`), refresh, rate limiter (`CJRateLimiter(1050)` ms), auto-retry on `1600001-1600003` (expired token) and `1600200` (QPS limit), logs critical error on `1600014` (API access suspended), and falls back to `cj.sandbox.ts` when `CJ_API_KEY` is missing or starts with `sample_` / `dev_`.
  - `cj.product.ts`: Live categories, `/product/list` with `/product/listV2` fallback, `/product/query` details, cached in `cjMemoryCache` (5 min list, 30 min detail, 1 hr categories/warehouses).

### Frontend (`client/src/`)
- `services/api.client.ts`: Axios wrapper with token injection and caching (`apiCache.ts`, `cacheStorage.ts`).
- `hooks/`: `useCatalogPagination.ts`, `useDebounce.ts`, `useOrders.ts`, `useOrderDetail.ts`, `useSkuMappings.ts`, `useProductDetail.ts`, `useStorefrontCatalog.ts` — now backed by **TanStack Query** (`@tanstack/react-query`) for server state (caching, dedup, background refetch) via `client/src/lib/queryClient.ts` + `client/src/query/queryKeys.ts`.
- `stores/`: **Zustand** (`zustand`) for shared client/UI state (`client/src/stores/uiStore.ts`); `AdminLayout` mobile menu uses it.
- Prefetch helpers: `client/src/lib/prefetch.ts` warms the cache on nav hover.
- `context/`: `AuthContext.tsx`, `CartContext.tsx`, `NotificationContext.tsx`, `SavedProductsContext.tsx`.

### Prisma schema layout (changed 2026-12-10)
- The schema is a **folder**, `server/prisma/schema/` (`schema.prisma`, `enums.prisma`, `order.prisma`, `catalog.prisma`, `admin.prisma`, `payment.prisma`), not a single file: the single file had reached 250 non-empty lines, where `npm run lines` fails.
- `prisma.config.ts` must name **both** `schema: 'prisma/schema'` and `migrations: { path: 'prisma/migrations' }`. Without the second, every Prisma CLI command reports "No migration found in prisma/migrations" *and still says "Database schema is up to date"*, which looks like success.

## 5. Known Gotchas & Lessons Learned

1. **Prisma Client Sync**: Whenever `server/prisma/schema.prisma` changes (or after pulling), run `npm run prisma:generate` before `npm run type-check` or starting the server.
2. **Line-Count Guard (`npm run lines`)**: `scripts/count-lines.mjs` enforces a **hard 200 non-empty line maximum** on all code files (`.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.css`) across `client/src`, `server`, and `scripts` (`.prisma`/`.sql` files warn > 200 and fail > 250). Split large modules into helpers/subcomponents when approaching 200 lines.
3. **CJ API Suspension (`1600014`)**: If live products suddenly return `0` items, check server logs for `code 1600014`. Reactivate at `https://www.cjdropshipping.com/my.html#/authorize/APIStores` or generate a new key at `https://www.cjdropshipping.com/my.html#/authorize/API`, update `CJ_API_KEY` in `server/.env`, and restart the server (to clear `cjMemoryCache`).
4. **CJ Sandbox Mode**: Prefixing `CJ_API_KEY` with `sample_` or `dev_` routes CJ calls to `server/integrations/cj/cj.sandbox.ts` for offline/mock testing.
5. **Local Postgres Port Collisions**: `PG_PORT` in `server/.env` must point at a free port. On this machine `5432` is a Windows service (`postgresql-x64-19`) and `5433` is published by the `scholarbot-db` Docker container, so the embedded cluster uses `5434`. `scripts/devDatabase.mjs` now detects an already-running cluster (live PID in `.pgdata/postmaster.pid`) and reuses it while staying alive (required because `concurrently -k` kills the whole stack when any child exits), and it clears a stale `postmaster.pid` left by a crashed server before starting. `localhost:4001` and `127.0.0.1:4001` can resolve to *different* servers (IPv6 vs IPv4 listeners), so always confirm `/health` reports `"service":"Retailer Dropshipping Backend"`.
6. **Windows Sandbox Behavior**:
   - Running `npm run test` inside a restricted sandbox passes unit tests (19/24) while `tests/e2e/googleAuthE2e.test.ts` (5 tests) fails with `EACCES` on `127.0.0.1` port binding. Run e2e tests or user-facing dev servers outside the sandbox when local port binding/browser access is needed.
7. **Docker Deployment** (`docker-compose.yml`, see `DOCKER.md`):
   - Four services: `db` (postgres:18-alpine), `api`, `worker` (same image, entrypoint `node dist/worker.js`), `web` (nginx serving the Vite build).
   - `postgres:18` stores data in a version-specific subdirectory, so the volume must mount **`/var/lib/postgresql`**, not `/var/lib/postgresql/data`; the wrong path makes `db` restart-loop.
   - `server/config/env.ts` requires a non-empty `CJ_API_KEY`, so compose defaults it to `dev_sandbox` (offline CJ sandbox). A real key enables live API calls.
   - The `api` entrypoint runs `prisma migrate deploy` on every start, then seeds only when `RUN_SEED=true`.
   - `VITE_*` values are baked in at build time — changing `VITE_API_BASE_URL` requires `docker compose build web`.
   - Host ports default to `5435/4100/8081` because `5432`, `5433`, `4000`, and `8080` are occupied on this machine. `localhost:8080` is another project's `api.exe`.
8. **Payment settings (DS-37)**: Stripe keys are set in the admin panel at `/admin/payments/settings` and stored encrypted in `payment_settings`; `.env` (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) is only the fallback. Saving a key needs `PAYMENT_SETTINGS_ENCRYPTION_KEY` in `server/.env` — generate with `npm run payments:key --prefix server`. Replacing that key makes stored secrets unreadable; they must be re-entered. The database user here **cannot create a shadow database**, so `prisma migrate dev` fails with P3014: generate migration SQL with `prisma migrate diff --from-schema-datasource prisma/schema --to-schema-datamodel prisma/schema --script` and apply it with `prisma migrate deploy`.
9. **Seeded Dev Accounts** (`server/prisma/seed.ts`):
   - `admin@retailer-system.com` (`superadmin`)
   - `battambangprogrammer@gmail.com` (`superadmin`)
   - `operator@retailer-system.com` (`operator`)
   - `support@retailer-system.com` (`support`)
   - Dev TOTP helper: `npx tsx server/scripts/devTotp.mjs <BASE32_SECRET>`
   - Password reset helper: `npm run set-password --prefix server -- <email> '<newPassword>'`
