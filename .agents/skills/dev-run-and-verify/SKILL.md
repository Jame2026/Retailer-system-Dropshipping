---
name: dev-run-and-verify
description: >-
  Run, type-check, line-check, test, and verify the fullstack Retailer Dropshipping
  Automation System (embedded PostgreSQL, Express API, Vite React client, and cron worker).
  Use when starting the app, verifying changes, debugging startup failures, or running checks.
---

# Dev Run & Verify

## 1. Pre-flight Checks

1. If `server/prisma/schema.prisma` was modified or you just pulled changes, regenerate the Prisma client first:
   ```bash
   npm run prisma:generate
   ```
2. Run TypeScript checks across both backend and frontend:
   ```bash
   npm run type-check
   ```
3. Check the project line-count rule (max 200 non-empty lines per code file; `.prisma`/`.sql` warn > 200, fail > 250 across `client/src`, `server`, `scripts`):
   ```bash
   npm run lines
   ```

## 2. Running the Full Stack

From the repo root:
```bash
npm run dev
```
This launches four concurrent processes:
- `DB`: Embedded PostgreSQL on `localhost:5432` (`server/scripts/devDatabase.mjs`, data in `server/.pgdata/`)
- `SERVER`: Express API on `http://localhost:4001` (`server/server.ts`)
- `CLIENT`: Vite dashboard & storefront on `http://localhost:5173` (`client/vite.config.ts`)
- `WORKER`: Background cron jobs (`server/worker.ts`)

> Note: On Windows, if the user needs to open `http://localhost:5173` in their browser, run `npm run dev` outside any restricted sandbox.

## 3. Verification Commands

1. **Backend health check**:
   `GET http://localhost:4001/health` -> expect HTTP `200` with `{"status":"healthy",...}`.
2. **Live CJ catalog check**:
   `GET http://localhost:4001/api/catalog/products?page=1&limit=4` -> expect `success: true` and populated items.
3. **Unit & E2E tests**:
   ```bash
   npm run test
   ```
   - Note: `server/tests/e2e/googleAuthE2e.test.ts` binds local loopback ports; inside a restricted sandbox it fails with `EACCES`, while the remaining unit suites run normally.
4. **Headless Chrome UI audits** (requires `npm run dev` running and Chrome installed):
   - Auth flow check: `node scripts/check-auth-flows.mjs`
   - Admin light-theme audit:
     ```bash
     npx tsx server/scripts/devSession.mjs admin@retailer-system.com '<password>' > /tmp/session.json
     node scripts/verify-admin-ui.mjs "<token>"
     ```
