# Project Tasks & Working Log

> **For AI assistants**: Check this file at the start of a session to see current progress, active state, and open work. Update it when major tasks are completed or new requirements are agreed upon.

## Current Environment State

- **Git branch**: `claude/project-thread-w6ljhw`
- **Docker**: stack verified from a clean volume on host ports `db:5435`, `api:4100`, `web:8081` (`DOCKER.md`). Local `.env` has `RUN_SEED=false`; the volume is already seeded.
- **Prisma Client**: Generated and in sync with `server/prisma/schema.prisma` (`npm run type-check` passes for both `server` and `client`).
- **CJ Dropshipping Integration**: Active with live API key (`openId: 69141`, ~1.72M live products verified via `GET /api/catalog/products`).
- **Dev Stack**: Configured to run via `npm run dev` (`DB:5434`, `SERVER:4000`, `STORE:3000`, `ADMIN:3001`, `WORKER`).

## Completed Recently

- [x] Inspected fullstack architecture, scripts, database setup, and worker jobs.
- [x] Regenerated Prisma Client and verified `npm run type-check` passes cleanly on both `server` and `client`.
- [x] Diagnosed CJ catalog empty-result issue (`code 1600014`), updated `CJ_API_KEY`, verified ~1.72M live products.
- [x] Created persistent AI context files (`AGENTS.md`, `.agents/MEMORY.md`, `.agents/TASKS.md`, `.agents/DECISIONS.md`, `.agents/skills/*`).
- [x] Enforced strict 200 non-empty line limit per code file (`npm run lines`).
- [x] Separated Storefront and Admin logos, ports, and origins.
- [x] Added DB-persisted `SavedProduct` feature + customer login/signup with pending-save sync on login.
- [x] Added `StoreProductModal` quick-view with variants/gallery/quantity selector.
- [x] Added 2-step `CheckoutForm` in `CartDrawer` with order submission to backend.
- [x] **CORS hardened** — `server/app.ts` now uses origin whitelist (dev: localhost:3000/3001; prod: `CORS_ORIGINS` env var). Added `CORS_ORIGINS` to `server/config/env.ts` and `.env.example`.
- [x] **Route ordering fixed** — `server/routes/api/order.routes.ts` static routes (`/my`, `/simulate`, `/override`) now declared before `/:id` patterns so Express resolves them correctly.
- [x] **Orders linked to users** — `client/src/utils/storeOrders.ts` now passes `customerId` in order payload; `CartDrawer` passes `user.id`; localStorage order-saving removed.
- [x] **CustomerOrdersList rewritten** — fetches live orders from `GET /api/orders/my` (DB-backed, auth-required); supports cancel within hold window via `POST /api/orders/:id/cancel`; shows status badges, tracking, loading skeletons.
- [x] **Explore tab uses real data** — `UserPortalPage` Explore tab now loads live catalog products via `catalogService` instead of hardcoded mock items.
- [x] **`client/.env` updated** — added `VITE_APP_MODE=all`; updated `client/.env.example` with all required vars.
- [x] **15-point polish & bugfix pass** — built `/shop/:id` ([StoreProductDetailPage.tsx](file:///c:/Users/USER/Desktop/Retailer-system-Dropshipping/client/src/pages/storefront/StoreProductDetailPage.tsx)) and 404 ([NotFoundPage.tsx](file:///c:/Users/USER/Desktop/Retailer-system-Dropshipping/client/src/pages/storefront/NotFoundPage.tsx)), added customer profile/password editor ([CustomerProfileCard.tsx](file:///c:/Users/USER/Desktop/Retailer-system-Dropshipping/client/src/components/storefront/CustomerProfileCard.tsx)), fixed `CartDrawer` post-login email sync and `StorefrontCatalogPage` URL `maxPrice` reset, replaced native `confirm()` with `ConfirmDialog`, added Explore live refresh, removed 8 duplicate admin routes, added CJ `ORDER` webhook DB sync (`webhook.service.ts`), cached `getStorefrontMeta`, added `orderNumber` idempotency + `sessionStorage` checkout attempt key, added `retryBilling.job` delay, computed real `avgFulfillmentHours`, and added CJ balance loading skeleton.
- [x] **Reorder & Buy Again feature** — added `reorder.service.ts` + `reorder.helpers.ts`, customer endpoints `GET /api/orders/my/products` and `POST /api/orders/:id/reorder`, `reorderService.ts`, `BuyAgainGrid.tsx`, `CustomerOrderCard.tsx` (`Reorder Order` + per-item `Buy Again`), and **Buy Again** tab in `UserPortalPage.tsx`.
- [x] **Added Verification-First Rule** — added `.agents/rules/verify-before-change.md` and updated `AGENTS.md` to forbid guessing/predicting project structure and require verifying files, schemas, routes, and checks before and after edits.
- [x] **Color, Size & Quantity Selector** — added `cj.variant.parser.ts` (parsing CJ `productKeySet`/`variantKey`/inventory into structured `color`, `size`, `attributes`), `variantAttributes.ts`, `ProductPurchaseOptions.tsx`, and `QuantityStockBar.tsx` shared across `StoreProductDetailPage.tsx` and `StoreProductModal.tsx`.
- [x] **Admin Notifications Bell & Live Feed** — added staff-only `/api/notifications` + `/api/notifications/read` (`notification.service.ts`, `notification.controller.ts`, `notification.routes.ts`) backed by recent orders, billing failures, sourcing requests, and `AppSetting` read-tracking; replaced the dead `Header.tsx` button with icon-only `<HeaderNotifications />` (Bell icon + unread count badge + interactive dropdown).
- [x] **Storefront Minimal Editorial UI Overhaul** — replaced floating green gradient hero, rainbow tag gradients, and excess teal pills across `StoreHeader`, `HeroBanner`, `HomeTrustBar`, `HomeCategoryBar`, `StorefrontHomePage`, `ProductCard`, `StoreFooter`, `StorefrontCatalogPage`, `StoreProductDetailPage`, `ProductPurchaseOptions`, and `Logo` with a full-width (`max-w-[1440px]`), clean monochrome zinc/stone editorial layout.
- [x] **Card, Modal, Drawer & Page Animations** — added `.animate-backdrop-in`, `.animate-card-modal`, `.animate-drawer-in`, and `.animate-page-in` (with `prefers-reduced-motion` support) in `globals.css` and wired smooth hover/press/open transitions across `ProductCard`, `HeroBanner`, `StoreProductModal` (with Escape + backdrop close), `StoreProductGallery`, `StoreProductDetailPage`, and `CartDrawer`.
- [x] **Clean & Interactive `/user` Portal** — replaced the wordy gradient `UserPortalHeader` banner and 4 metric cards with a minimal header strip (`totalSaved` + interactive cart trigger), updated `UserPortalPage`, `SavedProductCard`, `BuyAgainGrid`, `CustomerOrdersList`, `CustomerOrderCard`, and `CustomerProfileCard` to clean monochrome zinc cards with tab-switch transitions.
- [x] **Balanced Blue & Green Storefront Accents** — added calm blue (`blue-700`/`blue-50`) for navigation, primary CTAs, active tabs, and option selections alongside forest green (`emerald-700`/`emerald-50`) for stock, shipping, checkout, and added-to-cart feedback while keeping clean light surfaces (`slate-50`/`white`).
- [x] **Local Dev Startup Fix (`PG_PORT` + `.env` Loading)** — updated `server/scripts/devDatabase.mjs` and `server/scripts/ensureDb.mjs` to load `server/.env` via `dotenv` so embedded PostgreSQL respects `PG_PORT` (configured to `5433` when `5432` is occupied by a local PostgreSQL service).
- [x] **Docker stack (2026-12-06)** — added `docker-compose.yml`, `docker-compose.override.yml`, `server/Dockerfile`, `client/Dockerfile`, `client/nginx.conf`, `server/scripts/docker-entrypoint.sh`, `.env.docker.example`, and `DOCKER.md`. Four services (`db`, `api`, `worker`, `web`) on host ports `5435/4100/8081`. The `api` entrypoint runs `prisma migrate deploy` then optional seed. Fixed two bugs found while containerising: `postgres:18` needs the volume at `/var/lib/postgresql` (not `.../data`), and `Order.customerId` + `SavedProduct` were missing from migration history — added `20261206091500_add_customer_and_saved_product`. Verified from a clean volume: 6 migrations apply, seed works, `admin123` login returns `authenticated`.
- [x] **Database connection restored (2026-12-06)** — Prisma returned `P1001` because the embedded cluster's `postmaster.pid` was stale (PID 4996 dead) and port `5433` was taken by the `scholarbot-db` Docker container. Cleared the stale pid, killed the orphaned io_worker, moved the cluster to `PG_PORT=5434`, baselined the 4 already-reflected migrations with `prisma migrate resolve --applied`, deployed `20261206090000_add_order_dispatch_lock`, and verified `PRISMA_CONNECTED { admins: 4, orders: 1, skus: 2 }`. API serves `/health` and live catalog data on `localhost:4000`.
- [x] **Security fixes (2026-12-06)** — `/api/auth/register` is superadmin-only (role read from DB) and the admin sign-up toggle is gone; Google sign-in creates `customer` accounts and staff go through 2FA; CJ webhooks verified with HMAC-SHA256 of the raw body (`CJ_WEBHOOK_OPEN_ID`, else 503); strict SKU mapping (unmapped or ambiguous variant goes to `MANUAL_REVIEW`, no `variants[0]` fallback); dispatch lock `Order.dispatchLockedAt` (migration `20261206090000_add_order_dispatch_lock`); every order status write goes through `services/order.stateMachine.ts`; dispatch planning moved to `order.dispatchPlan.ts` and the admin order list to `order.query.ts` to stay under 200 lines.

## Backlog / Next Candidates

- [ ] Check `origin/development` and feature branches before merging or deploying new features.
- [ ] Consider adding product detail page (`/shop/:id`) for SEO-friendly deep links.
