# Architecture Decision Records (ADRs)

> **Purpose**: Record *why* core design choices were made so developers and AI assistants do not accidentally undo intentional behavior.

## ADR-001: 6-Hour Order Hold Buffer
- **Decision**: New orders enter `PENDING_HOLD` with `holdExpiresAt = now + HOLD_BUFFER_HOURS` (default `6`) before `server/jobs/holdBuffer.worker.ts` dispatches them to CJ.
- **Why**: Gives customers and admins a window to cancel, edit addresses, or catch fraud/unmapped SKUs before paying the supplier.

## ADR-002: Embedded PostgreSQL for Local Dev
- **Decision**: Local development uses `embedded-postgres` (`server/scripts/devDatabase.mjs`, data in `server/.pgdata/`) on port `5432`, while production points `DATABASE_URL`/`DIRECT_URL` at managed PostgreSQL (e.g., Supabase).
- **Why**: Zero external Docker/Postgres installation required to run `npm run dev` on Windows/macOS/Linux.

## ADR-003: CJ Supplier + Local `SkuMapping` Overlay
- **Decision**: Live catalog queries come from CJ API 2.0 (`cj.product.ts`), overlaid with active `SkuMapping` pricing/titles in PostgreSQL (`catalog.service.ts`). CJ is the only supplier `order.dispatcher.ts` sends orders to; a `CUSTOM` mapping goes to `MANUAL_REVIEW` for hand fulfilment.
- **Why**: Avoids syncing 1M+ CJ products into local DB tables while still supporting custom store SKUs and markup rules.
- **Changed 2026-12-18 (DS-50)**: Zendrop was the backup supplier and was removed: its client, config, UI options, the "switch supplier" override and the `ZENDROP` enum value (migration `20261218120000_remove_zendrop_supplier`). Adding a supplier again means a new client, a `SupplierType` value with a migration, and a dispatch branch.

## ADR-004: 200-Line Maximum Per Code File
- **Decision**: `scripts/count-lines.mjs` (`npm run lines`) fails if any code file (`.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.css`) in `client/src`, `server`, or `scripts` exceeds 200 non-empty lines (`.prisma`/`.sql` warn > 200 and fail > 250).
- **Why**: Keeps modules focused, reviewable, and fast for both humans and AI context windows.

## ADR-005: ESM `.js` Extensions in TypeScript Relative Imports
- **Decision**: Relative imports across `server/` and `client/src/` use `.js` extensions even for `.ts`/`.tsx` files.
- **Why**: Required by the project's TypeScript/ESM module resolution settings (`tsc` + `tsx` + Vite).

## ADR-006: Runtime-Overridable Auth & Rate-Limit Settings
- **Decision**: OTP (`AUTH_REQUIRE_OTP`, step, window) and rate limits default from `server/.env` and are overridable via the `AppSetting` table (`GET/PUT /api/auth/settings`).
- **Why**: Lets superadmins toggle 2FA/rate limits from the UI without restarting the server.

## ADR-007: Stripe Credentials Live in the Database, Encrypted, with `.env` as Fallback
- **Decision**: Stripe mode, keys and switches are rows in `payment_settings`, edited at `/admin/payments/settings`. The secret key and webhook signing secret are sealed with AES-256-GCM (`server/utils/secretBox.ts`) under `PAYMENT_SETTINGS_ENCRYPTION_KEY`. `getPaymentSettings()` merges that row over `STRIPE_SECRET_KEY`/`STRIPE_WEBHOOK_SECRET` **field by field**, so a half-configured row still works.
- **Why**: Keys change (rotation, test → live) far more often than deploys, and editing `.env` on a server is not something a shop owner should have to do. Encrypting at rest means a database dump is not a usable Stripe credential, unlike the CJ/Zendrop keys still kept as plaintext `AppSetting` rows.
- **Do not undo**: No endpoint may return a secret. `toMasked()` is the only shape the API emits — `sk_test_••••4242` plus `isSet`. An empty secret field in a save means "keep", never "clear".

## ADR-008: The Publishable Key Is Fetched at Runtime, Not Baked In
- **Decision**: `GET /api/payments/config` (public) returns `{enabled, mode, publishableKey, currency}`; `client/src/lib/stripe.ts` fetches it once per page load, with `VITE_STRIPE_PUBLISHABLE_KEY` as a per-field fallback.
- **Why**: Vite inlines `VITE_*` at build time, so a key saved in the admin panel could never reach the browser without a rebuild — which would have made the settings page quietly half-functional.

## ADR-009: A Refund Endpoint Never Writes the Order Status
- **Decision**: `POST /api/admin/payments/:orderId/refund` calls Stripe and stops. The order moves only when the signed `charge.refunded` webhook arrives (`payment.chargeEvents.ts`).
- **Why**: A refund can equally be issued from the Stripe dashboard. One path to the status change means both routes leave the database in the same state, and the money is always confirmed by Stripe's signature rather than by our own optimism — the same rule `markOrderPaid` already follows for payment.
- **Consequence**: `REFUNDED` had to become reachable from every status a paid order can occupy, not just `SHIPPED`/`DELIVERED`/`CANCELLED`.

## ADR-010: Prisma Schema Is a Folder
- **Decision**: `server/prisma/schema/` holds `schema.prisma`, `enums.prisma`, `order.prisma`, `catalog.prisma`, `admin.prisma` and `payment.prisma`. `prisma.config.ts` names `schema: 'prisma/schema'` **and** `migrations: { path: 'prisma/migrations' }`.
- **Why**: The single file hit 250 non-empty lines, the exact point where `npm run lines` fails (ADR-004), and DS-37 added two models.
- **Gotcha**: Omitting the explicit `migrations.path` makes every Prisma CLI command report "No migration found" while still printing "Database schema is up to date".
