# Dropship project – task tracker

Stack **as built**: Node.js + TypeScript, Express 4.21, PostgreSQL via **Prisma**, zod,
React/Vite client (`client/`), Express server (`server/`). Products from CJ Dropshipping.

Status key: `[ ]` to do · `[~]` in progress · `[x]` done · `[!]` blocked

- [x] 2026-12-17 — Connected AI-WORKSPACE/MasterPrompt.md to repository startup, task guides and security checks. Verified 176 local links and 273 tests.

**Storefront roadmap:** [`STOREFRONT_ROADMAP.md`](./STOREFRONT_ROADMAP.md) tracks prioritized UI phases, owner, status, and test evidence.

**Critical path (do first):** DS-01 → DS-03 → DS-04/05 → DS-06/07 → DS-09/10 → DS-13/14 → DS-15/17/18 → DS-22

> **Audit 2026-12-09.** The tracker (and the mirrored xlsx) had every task at "To do"; the code was
> far ahead. Statuses below are from reading the code. Baseline at audit: `npm run type-check`
> clean, `npm test` 87/87 pass.
>
> **Architecture differs from CLAUDE.md** — worth knowing before picking up a task:
> - Prisma ORM + `prisma/migrations/`, not plain SQL + `pg`. Express 4, not 5.
> - The pipeline was built to ingest **Shopify** orders (`Order.externalOrderId` is still mapped to
>   the `shopifyOrderId` column) and already-paid orders. The storefront was added later on top.
> - Order statuses are the fulfilment set (`PENDING_HOLD`/`PROCESSING`/`DISPATCHED_TO_SUPPLIER`/…),
>   not the `pending_payment → paid → sent_to_cj` set in CLAUDE.md. DS-18 reconciles these.
> - Stripe intent/webhook code and dependencies exist, but live provider credentials are not configured. Per the user decision, customer checkout uses local demo payment only; the demo route is blocked in production.
> - See DS-36: money is `Float` in the schema, which breaks the integer-cents rule.
>
> **Worked on 2026-12-09:** DS-13 and DS-14 (see those entries). After: 107 tests pass, typecheck clean.
> **Worked on 2026-12-10 (backend review):** DS-37, DS-38, DS-39 (see "Added during the backend review"). After: 125 tests pass, server typecheck clean, 0 production vulnerabilities.
> **Worked on 2026-12-10 (DS-40):** repeated CJ webhooks are now ignored (see DS-40). After: 156 server tests pass, server typecheck clean.
> **Worked on 2026-12-10 (storefront Phase 1):** checkout now uses local demo payment only, server cart pricing gates checkout, pending-order reuse is fingerprinted, and payment policy claims are corrected. `npm test` covers 149 server tests + 8 storefront regression tests; root type-check, lint script, and production build pass.

---

## Phase 1 – Setup

- [!] **DS-01 Activate Stripe account** (business details, payout bank, statement descriptor) · High · 1d
  - Done when: account works in live mode and payouts reach your bank. Account is in your own or your company's name.
  - Blocked: account-level task I can't do. No `STRIPE_*` keys exist yet, so DS-15/17/21 can't be verified live.
- [x] **DS-02 Get CJ API access and test authentication** · High · 0.5d
  - Done when: access token obtained and refreshed through the API; a test call returns products.
  - `server/integrations/cj/cj.client.ts` handles token + refresh; `CJ_API_KEY` wired in `.env.example`.
- [x] **DS-03 Scaffold the repo** (backend, frontend, env config) · High · 1d
  - Done when: project runs locally; linting set up; README has setup steps.
  - Root `npm run dev` runs DB + server + store + admin + worker; `type-check`/`lint` scripts; README documented.
- [x] **DS-04 Database schema and migrations** · High · 1.5d · after DS-03
  - Done when: tables exist; migrations run cleanly.
  - 6 Prisma migrations apply cleanly. Model names differ: `Order`, `OrderItem`, `SkuMapping`,
    `ProductVariant`, `Fulfillment`, `BillingTransaction`, `AdminUser`, `Coupon`, `SavedProduct`.
  - Gaps vs. the original list: **no `payments` table and no `webhook_events` table** (both are DS-17).
- [x] **DS-05 Secrets and environment config** · High · 0.5d · after DS-03
  - Done when: Stripe secret key, webhook secret and CJ key live in .env (not committed), with separate test and live values.
  - zod-validated `server/config/env.ts`; `.env` gitignored; `.env.example` complete **except Stripe** (DS-15).

## Phase 2 – Catalog (CJ)

- [x] **DS-06 CJ API client module** · High · 2d · after DS-02, DS-05
  - Done when: token refresh, rate limit (1 req/sec), retries and errors handled in one place.
  - `cj.client.ts` + `cj.limiter.ts`; product/order/sourcing modules on top; sandbox mode.
- [x] **DS-07 Admin: search CJ products and import selected ones** · High · 2d · after DS-04, DS-06
  - Done when: admin searches CJ, picks a product, and it is saved locally with its variants and images.
  - `sourcing.controller.ts` + `CjProductsPage.tsx`; variants via `cj.variant.parser.ts` (4 tests).
- [ ] **DS-08 Scheduled product sync** (cost, stock, images) · Medium · 1.5d · after DS-07
  - Done when: job updates cost and stock; out-of-stock variants are hidden automatically.
  - Not started. `server/jobs/` has holdBuffer, retryBilling and trackingSync only — no product sync.
- [x] **DS-09 Pricing rules** (CJ cost + shipping + margin) · High · 1d · after DS-07
  - Done when: selling price is calculated on the server; margin and rounding are configurable.
  - `pricing.service.ts` (markup × cost + buffer, charm pricing), admin `PricingRulesPage.tsx`,
    runtime-overridable via `AppSetting`. 3 tests.
- [x] **DS-10 Shipping cost and delivery time by country** · Medium · 1.5d · after DS-06
  - Done when: CJ freight calculation used at checkout; delivery estimate shown on the product page.
  - `shipping.controller.ts` → CJ `freightCalculate`; shown on the product page.
  - Note: the storefront *checkout* total used hardcoded client-side shipping, not this. Fixed in DS-14.

## Phase 3 – Storefront

- [x] **DS-11 Home, category and listing pages with search** · High · 2d · after DS-07
  - Done when: paginated listing, category filter and search; works on mobile.
  - `StorefrontHomePage.tsx`, `StorefrontCatalogPage.tsx`, pagination + filter bar + trending.
- [x] **DS-12 Product detail page with variant selection** · High · 1.5d · after DS-11
  - Done when: choosing a variant updates price, image and stock status.
  - `StoreProductDetailPage.tsx`.
- [x] **DS-13 Shopping cart** · High · 1.5d · after DS-12
  - Done when: add/update/remove items; prices always recalculated from the database, never taken from the browser.
  - Cart UI done (`CartContext`, `CartDrawer`, `CartItemRow`, `CartFooter`).
  - **Fixed 2026-12-09:** the browser used to send `price`, `subtotal_price` and `total_price`, and
    `ingestStoreOrder` stored them verbatim. New `server/services/cart.service.ts` prices every
    line from the catalog variant → catalog product → active SKU mapping, in that order, and
    refuses a line it cannot price rather than falling back to a client figure. All arithmetic is
    in integer cents. `POST /api/orders/price-cart` exposes it so the storefront can display a
    trustworthy total. Duplicate lines are merged before the per-line quantity cap is applied.
  - Verified: 10 tests in `server/tests/cartPricing.test.ts`; live `price-cart` call returns
    31.75 × 2 = 63.50 + 4.99 shipping = 68.49 from the database.
- [x] **DS-14 Checkout form** (email, shipping address) · High · 1d · after DS-10, DS-13
  - Done when: validates address and country; shows shipping and total before payment; creates the order as `pending_payment`.
  - Form + address validation + `addressNormalizer` done.
  - **Fixed 2026-12-09.** Checkout used to post `financial_status: 'paid'` from the browser to a
    **public** `POST /api/orders/simulate`, so anyone could have an unpaid $0.01 order dispatched
    to CJ by `holdBuffer.worker` six hours later. Now:
    - `POST /api/orders/checkout` takes an address plus `{sku, variantId?, quantity}` and nothing
      else — the schema has nowhere to put a price or a financial status.
    - Orders are created `PENDING_PAYMENT` / `financialStatus: 'pending'`. `PENDING_PAYMENT` is a
      new `OrderStatus` that is absent from `DISPATCHABLE_STATUSES`, so no worker can ship it.
    - `markOrderPaid()` in `server/services/order.checkout.ts` is the single gate out of
      `PENDING_PAYMENT`. It compares the captured amount in cents and the currency against the
      order, sends any mismatch to `MANUAL_REVIEW`, ignores duplicates, and restamps the 6-hour
      hold from the moment of payment. DS-17's verified Stripe webhook will be its only caller.
    - `POST /api/orders/simulate` is now `authAdmin + requireStaff`; it still trusts its payload,
      so it is a staff/dev tool only.
  - Migration `20261209120000_add_pending_payment_status` (new enum value, `paidAmountCents`,
    `paidAt`, `financialStatus` index) applied and verified on the `dropship` database.
  - Verified: 10 tests in `server/tests/checkoutPayment.test.ts`, plus live probes — `/simulate`
    now 401; a checkout sending `price: 0.01`, `total_price: 0.01`, `financial_status: 'paid'`
    stored `totalPrice 68.49`, `item.price 31.75`, `PENDING_PAYMENT`, and the hold worker's own
    query does not return it.
  - **Not yet:** nothing can pay an order until DS-15/17, so storefront orders now correctly sit
    at `PENDING_PAYMENT` and never dispatch. Use the staff `/simulate` endpoint to exercise the
    fulfilment pipeline in the meantime.

## Phase 4 – Payment (Stripe)

- [~] **DS-15 Take payment from the saved order** · High · 1.5d · after DS-05, DS-14
  - **Scope changed on request (2026-12-10):** an embedded **Stripe Payment Element** inside the cart
    drawer, not a redirect to Stripe's hosted page. The card fields are Stripe-hosted iframes, so no
    card data touches this server, but the customer never leaves the storefront.
  - Built: `payment.intent.ts` (amount read from the stored order, `orderId` in metadata, one intent
    per order, idempotency key), `POST /api/orders/:id/payment-intent`, `stripe.client.ts` pinned to
    API `2026-11-18.endive`. Client: `StripePaymentSection.tsx`, `PaymentForm.tsx`,
    `useCheckoutPayment.ts`; these components remain for future provider setup but are no longer invoked by active storefront checkout, which uses local demo payment only.
  - Verified: 11 tests in `server/tests/paymentIntent.test.ts`; type-check, line limits and client
    build all pass. **Not verified live** — no `STRIPE_SECRET_KEY` exists yet (DS-01).
- [~] **DS-16 Payment success and cancel pages** · Medium · 0.5d · after DS-15
  - Built: `/checkout/return` (`PaymentReturnPage.tsx`) for methods that redirect (3-D Secure, bank
    pages); it only *reads* the intent status. In-drawer success and failure states are in
    `CartConfirmedView.tsx`. Not verified live.
- [~] **DS-17 Stripe webhook endpoint** · High · 2d · after DS-15
  - Done when: raw body + signature verified; handles async payment succeeded/failed; event IDs saved
    in `webhook_events` so duplicates are ignored.
  - Built: `POST /webhooks/stripe` on an `express.raw` route mounted before the JSON parser;
    `payment.webhook.ts` verifies the signature, claims the event id in the new `webhook_events`
    table, then calls `markOrderPaid` — still the only path to `paid`. Handles
    `payment_intent.succeeded`, `.payment_failed` and `.processing`; `checkout.session.*` is not
    used by this flow. Migration `20261210140000_add_stripe_payment` applied.
  - Verified: 9 tests in `server/tests/stripeWebhook.test.ts` (paid, underpaid, wrong currency,
    replay, missing metadata, unsupported type). **Not verified live** — needs
    `STRIPE_WEBHOOK_SECRET` from `stripe listen` (DS-01, and the Stripe CLI is not installed).
- [ ] **DS-18 Order status flow** · High · 1d · after DS-17
  - Done when: pending_payment → paid → sent_to_cj → shipped → delivered, plus cancelled and refunded; every change logged.
  - Partly in place: `order.stateMachine.ts` is a single compare-and-set gate with an explicit
    transition table (8 tests) — but it has no payment states and **history is logged, not stored**.
    Remaining: add the payment states (started in DS-14) and an order status history table.
- [x] **DS-19 Refunds from admin through the Stripe API** · Medium · 1d · after DS-18, DS-27
  - Done 2026-12-10 as part of DS-37. `paymentRefund.service.ts` computes the refundable amount on
    the server from `paidAmountCents - refundedAmountCents` (both `Int`), refuses anything above it,
    and sends `refunds.create` with an idempotency key keyed to the amount already refunded, so a
    double-clicked button refunds once. The endpoint never writes the order status: `charge.refunded`
    does, which means a refund issued in the Stripe dashboard lands identically.
  - `REFUNDED` was added to the state machine as a legal target from `PENDING_HOLD`, `HOLD_EXPIRED`,
    `PROCESSING`, `FAILED_BILLING`, `DISPATCHED_TO_SUPPLIER`, `SUPPLIER_PROCESSING` and
    `MANUAL_REVIEW`. It was previously reachable only from `SHIPPED`/`DELIVERED`/`CANCELLED`, so a
    refund on a paid-but-unshipped order could not have been recorded at all.
  - Verified: 15 tests in `server/tests/paymentRefund.test.ts`. **Not verified live** — no Stripe keys (DS-01).
- [x] **DS-20 Dispute (chargeback) handling and alerts** · Medium · 0.5d · after DS-17
  - Done 2026-12-10 as part of DS-37. `payment.chargeEvents.ts` handles `charge.dispute.created`
    and `charge.dispute.closed`, stamping `disputeStatus`/`disputeReason`/`disputedAt` on the order
    and logging an `error` when one opens. Charge events carry no order metadata, so they are matched
    back to the order through the stored `paymentIntentId`.
  - Surfaced in the admin panel: `GET /api/admin/payments/disputes`, a flag in the payments table and
    a `DisputeCard` on the payment detail page linking to the Stripe dashboard, where evidence is filed.
  - Remaining: alerting beyond the log line (email/external) stays with DS-25 and DS-35.
- [!] **DS-21 Payment testing with Stripe CLI and test cards** · High · 1d · after DS-17
  - Blocked on DS-01 (test keys).

- [x] **DS-37 Admin payment settings and management** · High · 2d · after DS-15, DS-17, DS-27
  - Requested 2026-12-10 as "DS-36"; that id already belongs to *Store money as integer cents*
    (Phase 4 addendum), so this task is DS-37.
  - Set up and manage the Stripe integration from the admin panel instead of only through `.env`.
  - Done when:
    - `payment_settings` holds one row per provider (`provider = 'stripe'`): mode (`test`/`live`),
      publishable key, encrypted secret key, encrypted webhook secret, currency, `enabled`,
      statement descriptor, `updatedBy`, `updatedAt`.
    - The secret key and webhook secret are encrypted at rest with AES-256-GCM under a new
      `PAYMENT_SETTINGS_ENCRYPTION_KEY` (32-byte base64), added to `server/.env.example` and to the
      zod schema in `server/config/env.ts`.
    - No endpoint ever returns a secret: masked only (`sk_test_••••4242`) plus `isSet: true/false`.
    - Key prefixes are validated — `sk_test_`/`pk_test_` in test mode, `sk_live_`/`pk_live_` in live
      mode, `whsec_` for the webhook secret.
    - Database settings take precedence and `.env` stays the fallback. One `getStripe()` factory
      builds and caches the Stripe client from the current settings and the cache is cleared on
      change; PaymentIntent creation (DS-15) and webhook verification (DS-17) both go through it.
    - Admin API under `/api/admin/payments`: `GET`/`PUT /settings`,
      `POST /settings/test-connection`, `GET /webhook-info`, `GET /payments` (paginated, filter by
      status and date), `GET /payments/:orderId`, `POST /payments/:orderId/refund`, `GET /disputes`.
    - Admin pages: payment settings, payments list, payment detail with a refund form behind a
      confirm step, and a visible banner whenever the store is in TEST mode.
    - Every settings change and refund is written to `admin_audit_log` (actor, action, before/after
      with secrets masked, timestamp).
    - Switching test → live requires typing `LIVE` to confirm.
    - Checkout refuses to start with a friendly error when payments are disabled or keys are missing.
    - Refund amounts are validated in integer cents against the refundable amount and sent with an
      idempotency key; the order status moves only on the `charge.refunded` webhook (DS-19).
    - No secrets in logs.
  - **Done 2026-12-10.** Admin → Payments, with a Payment settings page, a filterable payments list
    and a payment detail page carrying the refund form, dispute card and history.
  - Server: `utils/secretBox.ts` (AES-256-GCM, `v1.<iv>.<tag>.<ciphertext>`),
    `paymentSettings.service.ts` + `.helpers.ts` (database over .env, per field),
    `paymentAdmin.service.ts` / `.detail.ts`, `paymentRefund.service.ts`, `auditLog.service.ts`,
    `payment.chargeEvents.ts`, `validators/paymentAdmin.validator.ts`,
    `controllers/paymentAdmin.controller.ts`, `routes/api/paymentAdmin.routes.ts` and
    `paymentConfig.routes.ts`. Migration `20261210190000_add_payment_settings`.
  - `getStripe()` in `integrations/stripe/stripe.client.ts` is now settings-backed and async; it
    caches against the key that built it, so rotating a key in the admin panel takes effect on the
    next call rather than after a restart. Its two callers and 20 existing tests were updated.
  - **Routes are `/api/admin/payments/*`**, not `/admin/payments`, to match every other route in
    this server. Reads need `authAdmin + requireStaff`; settings writes, test-connection and refunds
    need `requireSuperadmin`, which re-reads the role from the database.
  - **The publishable key now reaches the browser at runtime.** It used to be baked in at build time
    from `VITE_STRIPE_PUBLISHABLE_KEY`, which a key saved in the admin panel could never override.
    Public `GET /api/payments/config` returns `{enabled, mode, publishableKey, currency}`;
    `client/src/lib/stripe.ts` fetches it and keeps the build-time value as a per-field fallback.
  - **Admin UI is React, not plain HTML in `/public/admin`** as the request suggested: the admin is a
    Vite SPA holding its JWT in `AuthContext`, so a `/public` page would sit outside
    `ProtectedRoute` and need a second login. No new framework was added.
  - `prisma/schema.prisma` was split into `prisma/schema/` (schema, enums, order, catalog, admin,
    payment) because it had reached 250 non-empty lines — the exact point where `npm run lines`
    fails — and this task adds two models. `prisma.config.ts` now names
    `migrations: { path: 'prisma/migrations' }`; without it Prisma reports "no migration found".
  - **Currency is stored but only USD is offered.** `cart.service.ts:51` types the cart currency as
    the literal `'USD'` and hardcodes it at line 191, so another currency would need FX and pricing
    work first.
  - Order status history is still derived from the order's own timestamps plus `Fulfillment` rows and
    the audit log. Real per-transition history remains DS-18.
  - Verified: `npm run type-check`, `npm run lines` and `npm test` (160 pass, 0 fail — 33 new) all
    clean, plus `npm run build --prefix client`. All 9 migrations applied to an empty schema with
    zero drift, then the throwaway schema was dropped. Live probes on `localhost:4001`:
    `/api/payments/config` returns `enabled:false` with no keys set, both admin routes 401 without a
    token, and a probe against the real database stored `v1.u4at…` ciphertext with no plaintext key
    in the row, returning `sk_test_••••4242` from the API (probe row deleted afterwards).
  - **Not verified live against Stripe** — no account or keys yet (DS-01). Untested in anger:
    test-connection, refunds, and the `charge.*` webhook handlers.

## Phase 5 – Fulfilment

- [~] **DS-22 Place CJ order after payment is confirmed** · High · 2d · after DS-06, DS-17
  - Done when: triggered only by a verified webhook; retries on failure; admin alerted if the CJ order fails.
  - Dispatch itself is solid: `order.dispatcher.ts` + `order.dispatchPlan.ts`, a dispatch lock so a
    double click / worker / retry can't send twice, strict SKU mapping, manual-review fallback,
    `retryBilling.job.ts` backoff, admin notification. 10+ tests.
  - **Not satisfied:** the trigger is the 6-hour hold-buffer timer, not a verified payment. Needs DS-17.
- [~] **DS-23 Pay CJ orders** (CJ balance) · High · 1d · after DS-22
  - `payBalance` called in dispatch; `BillingTransaction` records attempts; `FAILED_BILLING` + retry job.
  - Remaining: low-CJ-balance alert.
- [x] **DS-24 Tracking number sync** · High · 1.5d · after DS-22
  - Done when: CJ webhook or polling saves the tracking number and marks the order shipped.
  - Both: `trackingSync.job.ts` polling + HMAC-verified `POST /webhooks/cj` (`cjWebhook.test.ts`).
- [ ] **DS-25 Customer emails** · Medium · 1.5d · after DS-18
  - Not started. `notification.service.ts` is **in-app only** — no SMTP/provider, nothing is emailed.
- [x] **DS-26 Customer order tracking page** · Low · 1d · after DS-24
  - `UserPortalPage.tsx` + `GET /api/orders/my`; signed-in customers see status and tracking.

## Phase 6 – Admin

- [x] **DS-27 Admin login and roles** · High · 1d · after DS-04
  - Done when: admin area protected; passwords hashed; only admins can open /admin.
  - bcrypt + JWT, TOTP 2FA (RFC 6238 vectors tested), Google sign-in, rate limits,
    `authAdmin`/`requireStaff` roles, `ProtectedRoute`. `authLockdown.test.ts`.
- [x] **DS-28 Admin orders list and detail** · High · 2d · after DS-18, DS-27
  - Done when: shows payment status, CJ order status and tracking; retry button for failed CJ orders.
  - `OrdersPage.tsx` / `OrderDetailPage.tsx`; retry, sync-CJ, cancel, address edit, manual override.
  - Shows `financialStatus`, but it is not yet backed by a real payment (DS-17).
- [~] **DS-29 Admin product management** · Medium · 1d · after DS-07, DS-27
  - `SkuMapping.isActive` enable/disable + price override via `CatalogPage.tsx`.
  - Remaining: edit title/description.
- [~] **DS-30 Sales and margin report** · Low · 1.5d · after DS-28
  - `DashboardPage.tsx` has revenue/cost/margin charts on real data.
  - Remaining: Stripe fees (needs DS-17) and per-month breakdown.

## Phase 7 – Launch

- [x] **DS-31 Store policy pages** · High · 0.5d
  - Done when: shipping times, refund/return policy, terms, privacy and contact pages are live.
  - Done 2026-12-09. Five pages at `/policies/shipping`, `/policies/refunds`, `/policies/terms`,
    `/policies/privacy` and `/contact`, plus redirects from the usual short URLs
    (`/terms`, `/privacy`, `/returns`, `/refunds`, `/shipping`, `/policies`) so an external
    link never 404s. Linked from a new footer *Policies* column and the footer legal bar.
  - `client/src/config/storePolicy.ts` is the single source of truth. Figures are imported from
    the code that enforces them rather than retyped, so the pages cannot drift from reality: the
    free-shipping threshold and flat fee come from `cart.service.ts`, and the 6-hour change
    window mirrors `HOLD_BUFFER_HOURS`.
  - The privacy page describes what the code actually does: the exact fields stored, bcrypt password hashing, recipients (CJ Dropshipping, Google sign-in and carriers), and that no live payment provider currently receives card details. It also confirms the store sets no analytics or advertising cookies (verified: no tracker scripts anywhere).
  - **5 details are deliberately left as visible placeholders** — registered business name,
    registered address, governing law, support phone, returns address. They render in amber as
    `[Registered business name]` and a dev-only banner lists them. Nothing about the business
    identity is invented. Fill them in `storePolicy.ts` before launch.
  - Verified: `npm run verify:policies -- <origin>` drives headless Chrome over CDP — 16 checks
    (5 pages render with the right heading and no console errors, 6 redirects, 5 footer links)
    all pass. Pass `--strict` to also fail while placeholders remain; it correctly exits 1 today.
- [~] **DS-32 Security hardening** · High · 1d · after DS-17
  - Done: `express-rate-limit` (api/login/otp), zod validators, CORS allowlist, pino redaction,
    HMAC webhook verification, `errorHandler`.
  - Remaining: HTTPS/deploy (DS-33), CSRF protection, and the public-endpoint hole DS-13/14 fixes.
- [ ] **DS-33 Deploy and switch to live Stripe keys** · High · 1d · after DS-21, DS-32
  - Dockerfiles + `docker-compose.yml` + `DOCKER.md` exist; not deployed.
- [ ] **DS-34 Live end-to-end test order** · High · 0.5d · after DS-33
- [~] **DS-35 Logging, monitoring and error alerts** · Medium · 1d · after DS-33
  - pino structured logging + in-app admin notifications on failed dispatch.
  - Remaining: external error alerting, log retention, failed-webhook alerts.

## Added during the audit

- [ ] **DS-36 Store money as integer cents** · High · 2d
  - Done when: no `Float` money column remains; all arithmetic is on integers; existing rows migrated.
  - CLAUDE.md: "Money is stored as integer cents. Never use floats for totals." The schema uses
    `Float` for `Order.totalPrice`, `subtotalPrice`, `totalShipping`, `totalTax`, `supplierTotalCost`,
    `OrderItem.price`, `SkuMapping` costs/prices and `BillingTransaction` amounts.
  - Schema-wide change (migration + backfill + server + client + dashboard), so it is its own task.
    New code written from DS-13 on does its arithmetic in integer cents and only converts at the
    Prisma boundary, to avoid adding more float math before the migration.

## Added during the backend review (2026-12-10)

- [x] **DS-37 Keep supplier cost out of customer replies** · High · 0.5d
  - Done when: a customer can never see our cost, supplier IDs, internal notes or retry data.
  - Fixed: `GET /api/orders/:id`, `GET /api/orders/my` and the customer cancel reply now go through
    `toCustomerOrder()` (`server/utils/orderView.ts`). It is an allowlist, so a new database column
    stays hidden until someone adds it on purpose. Staff still get the full order.
  - Also: only staff trigger a CJ status sync when an order is opened, and "my orders" matches the
    email without caring about upper or lower case.
  - Verified: `server/tests/orderView.test.ts` (6 tests).
- [x] **DS-38 Harden login** · High · 0.5d
  - Done when: a removed or demoted account loses access quickly, and weak secrets cannot reach production.
  - `authAdmin` and `optionalAuth` now check that the account still exists and is active, and use the
    role from the database, not the token (cached 30 s; `forgetActiveUser(id)` clears it at once).
    Only HS256 tokens are accepted. A database error is a 500, not a fake "bad login".
  - In production the server refuses to start unless `JWT_SECRET` is 32+ characters and not a
    placeholder (RFC 7518 / OWASP: HS256 needs 256 bits) — `server/config/secrets.ts`.
  - `.env` no longer overrides real environment variables in production (it still does in development).
  - Verified: `authActiveUser.test.ts` (6), `jwtSecret.test.ts` (3), plus a real start-up check.
- [x] **DS-39 Limit public checkout and add security headers** · High · 0.5d
  - Done when: scripts cannot flood orders, and the API sends standard security headers.
  - `POST /api/orders/checkout`: 10 per 10 min per IP. `POST /api/orders/price-cart`: 120 per 10 min.
    Both are set with `RATE_LIMIT_CHECKOUT_*` / `RATE_LIMIT_PRICE_CART_MAX`.
  - `helmet()` is on. `TRUST_PROXY` (default 0) is the number of proxies in front of the API.
    Today nginx only serves the website, so 0 is correct. Set it to the exact number if you add a proxy.
  - Verified: `publicOrderLimits.test.ts` (3 tests).
- [x] **DS-40 Ignore repeated CJ webhooks** · High · 0.5d
  - Done when: each CJ event is saved once (a `webhook_events` table) and a repeat does nothing.
  - Done 2026-12-10. After the signature check, `webhook.controller.ts` saves one `webhook_events` row per push (`provider=cj`, key = topic + change type + `messageId`). A repeat answers 200 and does nothing. If handling fails, the row is removed so a redelivery still works.
  - From CJ's docs: `messageId` is the idempotency key, CJ does **not** retry a failed push, and it expects a 200 within 3 seconds. A missed event is therefore recovered by `trackingSync.job.ts`, not by CJ. A push with no `messageId` is still guarded only by the state machine.
  - Code: `server/services/webhook.dedupe.ts`. Tests: `server/tests/cjWebhookDedupe.test.ts` (7). After: 156 server tests pass, typecheck clean.
- [ ] **DS-41 Save order status history** · Medium · 1d · with DS-18
  - Done when: every status change is stored (who, when, from, to, why) and shown on the admin order page.
  - Today it is only written to the log, so it is lost on restart.
- [ ] **DS-42 Share rate limits between servers** · Medium · 0.5d
  - Done when: limits live in Redis, so they survive a restart and work with more than one API server.
  - `server/config/redis.ts` exists but nothing uses it. Use it, or delete it.
- [ ] **DS-43 Clean the repo** · Low · 0.5d
  - Open the 4 old helper scripts that are tracked in git (`server/init_db.cjs`, `server/setup_db.cjs`,
    `server/test_db_conn.cjs`, `server/scripts/_avatarcheck.mjs`) and check for passwords before deleting them.
  - Remove old logs from `server/` and the root; they are ignored by git but still on disk.
- [ ] **DS-44 Remove fake product images in order detail** · Low · 0.25d
  - `order.detail.controller.ts` swaps in a made-up CJ image chosen by words in the title (lamp, dress).
    Show the saved image, or a plain placeholder, instead.
- [ ] **DS-45 Let customers cancel an unpaid order** · Low · 0.25d · after DS-15
  - Self-cancel only works in `PENDING_HOLD`. An order stuck in `PENDING_PAYMENT` should also be cancellable.
- [ ] **DS-46 Refresh the xlsx tracker** · Low · 0.25d
  - `Dropshipping Project – Task Tracker (1).xlsx` still shows every task as "To do". `TASKS.md` is the source of truth.
## Added 2026-12-18 (storefront)

- [x] **DS-47 Home page: products trending in Europe** · Medium · 1d
  - Done when: the home page leads with CJ "Trending products" (`listV2` `productFlag=0`) that have
    stock in European warehouses (`countryCode` per market), ranked by markets then `listedNum`,
    refreshed daily; new hero, trust strip and collection layout in the brand teal; customer replies
    carry no supplier cost; type-check, lines, tests and SonarQube (or "unverified") recorded.
  - Done 2026-12-18: `GET /api/catalog/trending/europe` (24 items, cached 24 h, warmed at startup).
    CJ has no regional trending and little EU stock (DE 5, FR 5, GB 47), so per the user's choice the
    list is hybrid: CJ trending by `listedNum` + Google search-trend matches per market + EU stock.
    SonarQube unverified (MCP down). Mobile checked at 390 px with the API down (error state only).
  - Follow-up: CJ titles with "Dropshipping"/"Hot Selling" are only cleaned on this list, not the
    whole catalog (`cleanTitle` also feeds the variant parser, so change it with tests).
- [x] **DS-48 Storefront colors like the reference** · Medium · 0.5d · after DS-47
  - Done when: customer pages use gold buttons with dark text, warm near-black dark areas and cream
    surfaces (scoped `theme-store` class on `<html>`, admin stays teal); text contrast ≥ 4.5:1; no
    hard-coded teal on customer pages; type-check, lines, tests pass; desktop and mobile screenshots.
  - Done 2026-12-18: `storefront-theme.css` + `src/theme/storefrontTheme.ts`; slate mapped to variables
    (stone on customer pages); 78 class strings changed to `text-on-primary` / `hover:bg-primary-hover`
    on gold; Stripe form colours updated. Admin verified still teal. Needs a Vite restart to show.
- [x] **DS-49 Storefront header like the reference** · Low · 0.25d · after DS-48
  - Done when: dark header that blends into the hero, inverted logo, centred text nav with a gold
    active underline, plain icons (search, saved, account, cart with count); search still works on
    desktop and mobile; keyboard and screen-reader labels kept; checks and screenshots done.
  - Done 2026-12-18: `StoreHeaderNav.tsx`, `StoreHeaderSearch.tsx` (opens from the icon, Escape closes),
    account shown as an icon (sign-in link or avatar menu). One `aria-current` per page, checked.
- [x] **DS-50 Remove the Zendrop integration** · Medium · 0.5d
  - Done when: no Zendrop code, config, UI option or enum value remains; a migration drops
    `ZENDROP` from `SupplierType` (the 2 seed SKU mappings that used it as backup become NULL; no
    orders, fulfillments or billing rows used it); API starts; type-check, lines, tests pass.
  - Done 2026-12-18: removed the Zendrop dispatch and tracking branches, env vars, settings key,
    supplier types, validators, seed backups, UI options and the "Switch supplier" override (with
    only CJ it had nothing to switch to; `targetSupplier` is gone from the override API). Migration
    `20261218120000_remove_zendrop_supplier` clears Zendrop backups, then drops the enum value; it
    deliberately fails if any order/fulfilment/billing row still says ZENDROP. Applied locally; schema
    diff empty. type-check, lines, tests (206 + 27 + 54) pass; API boots, /health 200. SonarQube not
    run (Docker MCP unavailable): unverified.
- [x] **DS-51 Clean storefront header like the second reference** · Small · 0.25d
  - Done when: on the home page the header sits transparent over the trending hero and turns solid
    on scroll; nav is Home · Shop ▾ · Trending · My Orders with a gold active underline; only search,
    account and cart icons (thin, cart count in red); other pages keep a solid dark header; keyboard
    and mobile still work; checks pass.
  - Done 2026-12-18: home header is fixed + transparent over TrendHero (hero has pt-[72px]) and turns
    warm-black on scroll (>24px) or when search/menu opens; other pages sticky solid. Desktop nav
    Home · Shop ▾ (StoreShopMenu disclosure) · Trending · My Orders; mobile list unchanged. Heart left the
    bar (Saved Items stays in account + mobile menus). Checked by screenshot at 1280 and 390, no page
    errors; type-check, lines, tests pass. SonarQube not run (MCP unavailable): unverified.
- [x] **DS-52 Home hero background follows the trending products** · Small · 0.25d
  - Done when: the hero background is the current top-3 trending product (blurred, darkened),
    crossfading every 6 s in sync with a highlighted spotlight tile; pauses on hover/focus/hidden
    tab, static under reduced motion; dots let shoppers pick; text and header stay readable.
  - Done 2026-12-18: TrendHeroBackdrop (blurred top-3 photos, crossfade 1.4 s) + useRotatingIndex
    (6 s; pauses on hover/focus/hidden tab; static under reduced motion; dot click stops it). Active
    spotlight tile gets a gold ring. Verified in headless Chrome: rotates #1 to #2, click holds #3,
    reduced motion stays #1, no page errors; desktop + mobile screenshots. Checks pass. SonarQube unverified.
- [x] **DS-53 Full-width storefront layout** · Small · 0.25d
  - Done when: browsing pages (header, home, shop, product, account, footer) span the screen with
    small side padding, capped at 1920px; product grids add columns on wide screens instead of
    stretching cards; reading pages and admin unchanged; checks pass.
  - Done 2026-12-18: storefront containers max-w-7xl → max-w-[1920px] with px-4/sm:px-6/lg:px-10/2xl:px-14
    (header, footer, home sections, shop, account). Product page capped at 1440px (photo got too big).
    Shop grid xl:grid-cols-4. Screenshots at 1920 and 1280: no horizontal scroll, no page errors.
    Checks pass. SonarQube unverified.
  - 2026-12-18 follow-up (user request): removed the market filter chips (All Europe / Germany / ...) from the home trending collection.
- [x] **DS-54 Blog managed from admin** · Large · 2d
  - Done when: admins (staff) create, edit, preview, publish/unpublish and delete posts (title, slug,
    excerpt, Markdown body, cover image); every change is in the admin audit log; the store lists
    published posts at /blog and shows each at /blog/:slug; drafts never leave the admin API; post
    bodies render without raw HTML (no XSS) and links allow only http(s), mailto and site paths;
    migration applied; type-check, lines, tests pass.
- [x] **DS-55 About Us page** · Small · 0.25d
  - Done when: /about tells the store's story using only facts the site already enforces (read from
    config/storePolicy.ts and the ranking rules), no invented numbers; linked from header and footer.
  - Done 2026-12-18 (DS-54 + DS-55): BlogPost model + migration 20261218150000_add_blog_posts (additive;
    applied locally via db execute + migrate resolve). Public /api/blog/posts[/:slug][/:id/cover], admin
    /api/admin/blog CRUD (authAdmin + requireStaff, zod-validated, audited blog.post.*). Body is Markdown
    rendered by utils/markdown.ts into React elements (no raw HTML; links http(s)/mailto/site paths;
    images https). Covers: resized in the browser, stored in coverData, served from a versioned URL
    (coverSrc), never in lists. Store: /blog, /blog/:slug, /about (+ /about-us, /journal redirects);
    header nav Home · Shop · Trending · Blog · About Us (My Orders moved to account/mobile/footer).
    Admin: sidebar Blog, list with filters/search/delete, editor with Write/Preview + cover picker.
    New VITE_STOREFRONT_URL for admin links to the store. Verified: lifecycle e2e (drafts hidden, 404
    after unpublish, slug clash 409, cover headers, audit entries), screenshots, tests 223/38/59.
    SonarQube unverified.
  - Follow-up: `npm run prisma:generate` could not replace the engine DLL while the API runs (EPERM;
    same version, generated code is current). Re-run it once with the API stopped.
- [x] **DS-56 Footer like the reference, in our colours, with a real newsletter signup** · Medium · 1d
  - Done when: the store footer uses the reference layout (newsletter box over a curved notch, brand
    column, link columns, contact column, copyright on a curved rule) in the warm black / gold / cream
    theme; only real details are shown (no social icons or app badges until they exist); the email box
    saves subscribers in the database (validated, rate limited, bot trap, no "already subscribed" leak,
    consent time recorded); admins list, search, export CSV and delete subscribers (deletes audited);
    the privacy policy says what the newsletter keeps and how to leave; type-check, lines, tests pass.
  - Done 2026-12-18: footer split into StoreFooter + footer/NewsletterForm + footer/FooterShapes (notch and
    curved copyright rule as SVG; phones get a plain full-width tab). Only STORE_POLICY facts shown; phone
    appears only once supportPhone is filled. Table newsletter_subscribers (migration
    20261218170000_add_newsletter_subscribers, additive, applied locally). POST /api/newsletter/subscribe
    (newsletterLimiter 10/h/IP, hidden "website" bot trap, same answer for new and existing emails, renews
    consentedAt). Admin /admin/newsletter (sidebar "Newsletter"): list, search, CSV export (audited
    newsletter.exported, formula-safe cells), delete (audited with masked email). Privacy policy: new data
    row + retention line; lastUpdated bumped to 18 December 2026. Tests 233/38/63. SonarQube unverified.
  - Follow-up: sending newsletters (and a self-serve unsubscribe link) is not built; unsubscribing is by
    email to support for now, as the privacy policy says.
- [x] **DS-57 Hao Haang logo with seasonal styles, controlled from admin** · Medium · 1d
  - Done when: the store is renamed Hao Haang (logo, titles, footer, policies, admin portal; support email
    unchanged); the logo is the HH oval monogram + HAO HAANG wordmark drawn in code (crisp at any size,
    readable on dark and light backgrounds); it restyles by season (winter, spring, summer, autumn by the
    European calendar, colour + small mark) or stays Classic; admins choose Automatic / Classic / a fixed
    season in Settings with a live preview, and the change is audited; the favicon is the monogram;
    type-check, lines, tests pass.
  - Done 2026-12-18: logo drawn in SVG (components/common/brand/BrandEmblem.tsx: oval, inner ring, two
    overlapping Didone H's; wordmark in Bodoni Moda via .font-brand). Seasons and palettes in
    config/brandSeasons.ts (Dec–Feb winter, Mar–May spring, Jun–Aug summer, Sep–Nov autumn; Classic has no
    mark). Setting stored as app_settings row brand.logoSeason (no migration); GET /api/brand public,
    PUT /api/admin/brand staff + audited. Admin: Settings → "Logo & season" card with light/dark preview.
    Tab icon follows the season (SeasonFavicon); public/favicon.svg is the Classic emblem, generated from
    the same component. Store renamed Hao Haang (STORE_POLICY.storeName, titles, header label, admin login
    footer, which also had a garbled "Â©"). Support email and internal storage keys (voisen_cart, ...)
    deliberately unchanged. Tests 236/45/67. SonarQube unverified.
  - Update 2026-12-18: emblem redrawn from the official black-and-gold artwork (three stems sharing the
    middle one under one bar, wide flat serifs, thick outer + fine inner ring; measured on the 400 px file).
    Classic = black + gold; seasons keep the gold rings/monogram on their colour (winter uses silver).
  - Update 2026-12-18 (2): user supplied the final logo, the gold HH monogram alone on black. The oval and
    rings are gone; the emblem is the monogram on a rounded square tile (viewBox 100 × 100), measured on the
    1254 px file (stem 56, spacing 200, serif 145 × 13, bar 13, cap 357 px). Seasons recolour the tile
    and add the corner mark. favicon.svg regenerated.

- [x] **DS-58 Admin portal uses the store's look** · Small · 0.5d
  - Why: the admin portal was still teal and cool grey while the store is gold, warm black and cream.
  - Done when: every admin page, the admin sign-in and the dashboard charts use the store palette; text on gold stays dark; checks pass.
  - Done (2026-12-18): `theme-store` is set on <html> in `client/index.html` for the whole app; the per-route toggle (`src/theme/storefrontTheme.ts`) and its test were removed, replaced by `client/tests/appTheme.test.ts`. 301 hard-coded teal classes in admin components became theme tokens; gold text on white became `text-primary-dark` for contrast; six white-on-gold buttons and tabs now use `text-on-primary`; dashboard charts and the Processing status use gold, dark amber and warm black (green, amber and red kept for delivered, hold and problems). Checked at 1440 and 390 px.
  - Update (2026-12-18): admin top bar and sidebar now use the footer brown (bg-deep) with gold, active page as a gold pill.
