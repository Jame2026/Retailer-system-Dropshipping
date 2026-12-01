# Architecture Decision Records (ADRs)

> **Purpose**: Record *why* core design choices were made so developers and AI assistants do not accidentally undo intentional behavior.

## ADR-001: 6-Hour Order Hold Buffer
- **Decision**: New orders enter `PENDING_HOLD` with `holdExpiresAt = now + HOLD_BUFFER_HOURS` (default `6`) before `server/jobs/holdBuffer.worker.ts` dispatches them to CJ/Zendrop.
- **Why**: Gives customers and admins a window to cancel, edit addresses, or catch fraud/unmapped SKUs before paying the supplier.

## ADR-002: Embedded PostgreSQL for Local Dev
- **Decision**: Local development uses `embedded-postgres` (`server/scripts/devDatabase.mjs`, data in `server/.pgdata/`) on port `5432`, while production points `DATABASE_URL`/`DIRECT_URL` at managed PostgreSQL (e.g., Supabase).
- **Why**: Zero external Docker/Postgres installation required to run `npm run dev` on Windows/macOS/Linux.

## ADR-003: CJ Primary + Zendrop Backup + Local `SkuMapping` Overlay
- **Decision**: Live catalog queries come from CJ API 2.0 (`cj.product.ts`), overlaid with active `SkuMapping` pricing/titles in PostgreSQL (`catalog.service.ts`), with Zendrop as backup supplier during order dispatch (`order.dispatcher.ts`).
- **Why**: Avoids syncing 1M+ CJ products into local DB tables while still supporting custom store SKUs, markup rules, and supplier failover.

## ADR-004: 200-Line Maximum Per Code File
- **Decision**: `scripts/count-lines.mjs` (`npm run lines`) fails if any code file (`.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.css`) in `client/src`, `server`, or `scripts` exceeds 200 non-empty lines (`.prisma`/`.sql` warn > 200 and fail > 250).
- **Why**: Keeps modules focused, reviewable, and fast for both humans and AI context windows.

## ADR-005: ESM `.js` Extensions in TypeScript Relative Imports
- **Decision**: Relative imports across `server/` and `client/src/` use `.js` extensions even for `.ts`/`.tsx` files.
- **Why**: Required by the project's TypeScript/ESM module resolution settings (`tsc` + `tsx` + Vite).

## ADR-006: Runtime-Overridable Auth & Rate-Limit Settings
- **Decision**: OTP (`AUTH_REQUIRE_OTP`, step, window) and rate limits default from `server/.env` and are overridable via the `AppSetting` table (`GET/PUT /api/auth/settings`).
- **Why**: Lets superadmins toggle 2FA/rate limits from the UI without restarting the server.
