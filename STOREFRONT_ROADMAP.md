# Storefront Improvement Roadmap

Branch: `feature/ui-improvment`  
Baseline: `c8c37c2` (latest merged main)  
Audit: 10 December 2026

This document tracks customer-facing storefront improvements. Backend tasks remain in `TASKS.md`.

## Status workflow
- `Backlog`: identified, not ranked.
- `Prioritized`: ranked and ready.
- `In Progress`: being changed.
- `Fixed`: code changed, awaiting verification.
- `Testing`: validation underway or manual check needed.
- `Completed`: acceptance criteria met and evidence recorded.
- `Blocked`: requires external account, owner decision, real data, or user action.

Priority: `P0` checkout/trust; `P1` shopping experience; `P2` quality/consistency; `P3` polish.
Developer: ChatGPT via AI Commander. User approval required for business decisions, credentials, production actions, or changes affecting real customers.

## Audit findings
1. At audit baseline, cart drawer used Stripe Payment Element even though a separate development-only demo payment page/API existed; normal checkout did not use the demo route. Fixed in Phase 1.
2. At audit baseline, checkout created a Stripe PaymentIntent although real provider onboarding was deferred. The active storefront path now uses demo checkout only.
3. At audit baseline, pending-order cache was reused by email only. Phase 1 now fingerprints cart, variants, quantities, customer, and shipping.
4. At audit baseline, `useCheckoutPayment` created orders in a React effect; the active checkout no longer invokes that hook.
5. At audit baseline, cart display silently fell back to browser prices when server pricing failed. Checkout now requires server pricing.
6. Client has no component/hook interaction tests. Phase 1 adds isolated checkout-fingerprint regression tests; broader UI coverage remains backlog.
7. Policy placeholders are intentional and must block real launch until owner details are supplied.

## Phase 0 — Audit
- [x] P0-AUD-01 Inspect branch, worktree, routes, checkout/cart, and test scripts.
- [x] P0-AUD-02 Establish roadmap and workflow.
- [x] P0-AUD-03 Confirm clean worktree before edits.

## Phase 1 — Cart and checkout (active)
- [x] P0-CHK-01 Connect demo payment to normal checkout; no real card processing while onboarding is deferred. **Fixed; browser test pending.**
- [x] P0-CHK-02 Reuse pending order only when cart, variants, quantities, customer, and shipping match. **Fixed; 4 regression tests pass.**
- [x] P0-CHK-03 Require server cart pricing before checkout. **Fixed; root type-check and build pass.**
- [x] P0-CHK-04 Keep failed/cancelled attempts retryable; clear pending order/cart after success. **Code fixed; demo-payment tests pass; browser test pending.**
- [ ] P0-CHK-05 Verify focus, mobile drawer, and duplicate-submit behavior. **Testing; manual browser verification required.**

- [x] P0-CHK-06 Remove unverified payment-method logos and live-provider claims from footer, payment methods, terms, and privacy pages. **Fixed.**

Acceptance: server-verified total, valid shipping, clear demo payment, success/failure/cancel outcomes, correct order state. No card details or real charges.

## Phase 2 — Product discovery and catalog
- [ ] P1-CAT-01 Audit product cards: image fallback, prices/discounts, stock, variants, accessible actions. **Backlog.**
- [ ] P1-CAT-02 Verify search, filters, sorting, page size, pagination, and URL query-state. **Backlog.**
- [ ] P1-CAT-03 Verify variant selection updates SKU, price, image, stock, and add-to-cart payload. **Backlog.**
- [ ] P1-CAT-04 Improve no-results, loading, stale-cache, and API-error states. **Backlog.**

## Phase 3 — Responsive UI and consistency
- [ ] P1-UI-01 Audit header, desktop/mobile navigation, search, saved items, and cart entry points. **Backlog.**
- [ ] P1-UI-02 Standardize spacing, typography, buttons, borders, radii, shadows, and interaction states. **Backlog.**
- [ ] P1-UI-03 Verify homepage hero, categories, trust messaging, grids, and footer at mobile/tablet/desktop. **Backlog.**
- [ ] P2-UI-04 Check drawers/dialogs for overflow, focus order, Escape handling, and labels. **Backlog.**
- [ ] P2-UI-05 Review dormant Stripe-only components/config; remove or reactivate only after the owner chooses and configures a live provider. **Backlog.**

## Phase 4 — Customer account and orders
- [ ] P1-ACC-01 Audit sign-in, registration, session expiry, and return-to-shopping. **Backlog.**
- [ ] P1-ACC-02 Audit order list/detail, status labels, tracking, and customer data boundaries. **Backlog.**
- [ ] P2-ACC-03 Audit saved products, profile editing, and reorder/buy-again. **Backlog.**
- [ ] P2-ACC-04 Improve account empty/loading/error states. **Backlog.**

## Phase 5 — QA and launch readiness
- [ ] P1-QA-01 Expand client tests from fingerprint coverage to cart/checkout state and critical UI interactions. **Backlog.**
- [ ] P1-QA-02 Run end-to-end shopper journey on desktop and mobile. **Backlog.**
- [ ] P1-QA-03 Check console, broken images, accessibility, and critical API calls. **Backlog.**
- [ ] P2-QA-04 Check performance, image loading, metadata, and not-found behavior. **Backlog.**
- [ ] P2-QA-05 Reduce the current 554 kB minified client chunk and review existing Zod/Rollup annotation warnings. **Backlog.**
- [ ] P0-QA-05 Real launch blocked until owner confirms business identity, address, governing law, returns address, and payment provider. **Blocked.**

## Related backend backlog (`TASKS.md`)
DS-36 integer-cent money migration; DS-40 CJ webhook idempotency; DS-41 persistent order history; DS-42 shared rate limits; DS-43 legacy script/security cleanup; DS-44 remove fake order images; DS-45 cancel unpaid orders; DS-46 refresh spreadsheet tracker. Storefront work does not mark these complete.

## Verification log
| Date | Phase | Work | Evidence | Status |
|---|---|---|---|---|
| 2026-12-10 | 0 | Repository/checkout audit and roadmap. | Clean worktree before edits. | Completed |
| 2026-12-10 | 1 | Demo checkout integration, server-price gate, pending-order fingerprint, truthful payment disclosures. | 149 server tests + 4 storefront regression tests pass; root type-check, lint script, and production build pass. Manual browser verification remains. | Testing |
| 2026-12-10 | 1 | Policy route/content verification. | 5 policy routes, aliases, and footer links passed; 5 owner-supplied details remain unfilled. | Completed; launch details blocked |

## Manual verification still required

Run the app locally with the existing development environment and verify:
1. Add a product, open the cart, and wait for server price verification.
2. Change quantity or variant; confirm the displayed server price refreshes and checkout is disabled while refreshing.
3. Continue to checkout, enter valid shipping details, and confirm the demo payment page opens.
4. Test failed and cancelled outcomes; confirm the order remains unpaid and can be retried.
5. Test successful outcome; confirm the order is marked paid and the cart/pending-order cache are cleared.
6. In a production build, confirm demo and legacy payment-return routes redirect to the payment-availability page.

Do not enter real card or bank credentials. These checks are required before Phase 1 can be marked Completed.

## Commit convention
Use Conventional Commits describing delivered work, e.g. `fix: connect checkout to demo payment flow`, `fix: verify cart totals before checkout`, `style: improve responsive catalog`, `test: cover checkout interactions`. No generic merge messages. Do not push to `main` or deploy without approval.
