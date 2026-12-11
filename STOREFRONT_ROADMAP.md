# Storefront Improvement Roadmap

Branch: `feature/ui-improvment`  
Baseline: `13455f5` on `feature/ui-improvment`; latest `origin/main`: `c8c37c2`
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
6. Client initially had no component/hook interaction tests. Vitest, jsdom, and React Testing Library are now configured for focused cart/checkout UI coverage.
7. Policy placeholders are intentional and must block real launch until owner details are supplied.

## Phase 0 ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Audit
- [x] P0-AUD-01 Inspect branch, worktree, routes, checkout/cart, and test scripts.
- [x] P0-AUD-02 Establish roadmap and workflow.
- [x] P0-AUD-03 Confirm clean worktree before edits.

## Phase 1 ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Cart and checkout (active)
- [x] P0-CHK-01 Connect demo payment to normal checkout; no real card processing while onboarding is deferred. **Fixed; browser test pending.**
- [x] P0-CHK-02 Reuse pending order only when cart, variants, quantities, customer, and shipping match. **Fixed; 4 regression tests pass.**
- [x] P0-CHK-03 Require server cart pricing before checkout. **Fixed; root type-check and build pass.**
- [x] P0-CHK-04 Keep failed/cancelled attempts retryable; clear pending order/cart after success. **Code fixed; demo-payment tests pass; browser test pending.**
- [~] P0-CHK-05 Verify focus, mobile drawer, and duplicate-submit behavior. **Testing; keyboard focus is trapped, Escape closes the drawer, body scroll is locked, background siblings are inert, and focus is restored on close. Manual browser verification remains required.**

- [x] P0-CHK-06 Remove unverified payment-method logos and live-provider claims from footer, payment methods, terms, and privacy pages. **Fixed.**

Acceptance: server-verified total, valid shipping, clear demo payment, success/failure/cancel outcomes, correct order state. No card details or real charges.

## Phase 2 ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Product discovery and catalog
- [x] P1-CAT-01 Prevent out-of-stock variants from being added through product cards, quick view, or variant selectors. **Fixed; variant stock regression tests pass.**
- [x] P1-CAT-02 Make catalog and product-detail Retry actions bypass the client API cache. **Fixed; manual network retry test pending.**
- [x] P1-CAT-03 Refresh quick-view product/stock data and disable purchase controls while options are loading. **Fixed; manual quick-view test pending.**
- [x] P1-CAT-04 Validate catalog URL parameters and keep sort/filter/page state consistent. **Fixed; 2 query parser tests pass.**
- [x] P1-CAT-05 Ensure product-detail variant state resets correctly when navigating between products. **Fixed; type-check and build pass.**
- [~] P1-CAT-06 Improve no-results, loading, stale-cache, and API-error states. **Testing; product and category API responses are validated, real API failures reach visible retry states, cached product data remains visible with a sync warning, and retry bypasses service cache. 4 response-validation tests pass; manual offline/retry browser checks remain.**
- [~] **P1-CAT-07 Replace hard-coded category lists with live catalog metadata across homepage, hero, catalog sidebar, and footer.** **Testing; shared useStorefrontMeta query is implemented; manual data/UI check remains.**

Acceptance: unavailable variants cannot be purchased, retry actions bypass service cache, product detail does not retain stale variant state, and URL filters are normalized. Manual browser verification remains.

## Phase 3 ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Responsive UI and consistency
- [~] P1-UI-01 Audit header, desktop/mobile navigation, search, saved items, and cart entry points. **In Progress; route changes close the mobile menu, the panel is scrollable, Escape closes it, and the menu uses a semantic navigation landmark.**
- [~] P1-UI-02 Standardize spacing, typography, buttons, borders, radii, shadows, and interaction states. **Testing; shared Button, Card, Badge, Input, Select, Dialog, and ConfirmDialog primitives now consume the project color/radius/shadow tokens, use consistent form labels and control dimensions, reduce unnecessary surface shadows, and provide keyboard-visible focus styles. Automated tests/type-check/build pass; manual visual review across admin and storefront breakpoints remains.**
- [~] P1-UI-03 Verify homepage hero, categories, trust messaging, grids, and footer at mobile/tablet/desktop. **Testing; category content uses live catalog metadata, but visual device checks remain.**
- [~] P2-UI-04 Check drawers/dialogs for overflow, focus order, Escape handling, and labels. **Testing; cart dialog now traps keyboard focus, locks background scroll, makes the rest of the storefront inert, restores prior inert state, and returns focus to the opener. Manual keyboard/screen-reader checks remain.**
- [ ] P2-UI-05 Review dormant Stripe-only components/config; remove or reactivate only after the owner chooses and configures a live provider. **Backlog.**

## Phase 4 ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Customer account and orders
- [~] P1-ACC-01 Audit sign-in, registration, session expiry, and return-to-shopping. **Testing; post-login redirects are restricted to safe storefront paths, and temporary verification outages no longer erase a valid local session. Manual login/expiry checks remain.**
- [~] P1-ACC-02 Audit order list/detail, status labels, tracking, and customer data boundaries. **Testing; malformed order payloads now surface as errors, refunded/attention-needed filters are available, item-level reorder requires a real match, and tracking uses the returned tracking company. Manual account/order checks remain.**
- [~] P2-ACC-03 Audit saved products, profile editing, and reorder/buy-again. **Testing; a pre-login saved product is retained until server sync succeeds, and buy-again no longer falls back to an unrelated item index. Manual save/profile/reorder checks remain.**
- [~] P2-ACC-04 Improve account empty/loading/error states. **Testing; saved items now show loading skeletons, retryable sync errors, and a true empty state; previous-account saved items are cleared when the signed-in identity changes. Order-fetch failures no longer look like empty history. Manual account checks remain.**

## Phase 5 ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â QA and launch readiness
- [~] P1-QA-01 Expand client tests from fingerprint coverage to cart/checkout state and critical UI interactions. **Testing; 49 React interaction tests now cover AuthProvider lifecycle, admin access/redirect policy, protected routes, cart drawer visibility/close/focus behavior, checkout guards, and lazy route smoke tests. Full browser journey remains pending.**
- [ ] P1-QA-02 Run end-to-end shopper journey on desktop and mobile. **Backlog.**
- [ ] P1-QA-03 Check console, broken images, accessibility, and critical API calls. **Backlog.**
- [~] P1-QA-06 Admin authentication and role authorization. **Testing; guard waits for session verification, permits only superadmin/operator/support, and validates same-origin admin return paths. 26 new policy/route tests pass; manual session/revocation checks remain.**
- [~] P1-QA-07 AuthProvider session lifecycle and cross-tab consistency. **Testing; malformed/orphaned profiles are cleared, stale verification responses cannot restore a logged-out session, temporary outages preserve a cached session, and logout synchronizes across tabs. 8 provider lifecycle tests pass.**
- [~] P1-QA-08 Server-side JWT revocation and immediate role/deactivation invalidation. **Testing; AdminUser has a persistent tokenVersion, logout increments it, password changes increment it, and middleware checks the current database account/version on every request (no 30-second process cache). Access tokens and pending OTP/2FA setup challenges are version-bound. Migration is created but deliberately not applied to any database. Logout/revocation tests pass; production migration and manual browser/session checks remain.**
- [ ] P2-QA-04 Check performance, image loading, metadata, and not-found behavior. **Backlog.**
- [~] P2-QA-05 Reduce the oversized client bundle and review Zod/Rollup annotation warnings. **Testing; route-level lazy loading split the storefront layout, home, catalog, and product-detail routes. Latest production build: largest chunk 380.42 kB minified (gzip 122.71 kB), below the 500 kB warning threshold. Two non-fatal Zod annotation warnings remain; no bundle-size warning. Browser/network waterfall checks remain.**
- [ ] P0-QA-05 Real launch blocked until owner confirms business identity, address, governing law, returns address, and payment provider. **Blocked.**

## Current development ownership
- **Developer:** ChatGPT via AI Commander (implementation, automated tests, documentation, and verification).
- **Product/business owner:** User (business facts, payment-provider choices, credentials, and production/deployment approvals).
- **QA:** automated checks by the developer; user browser review for visual behavior not available through the remote shell.
- **Working tree:** existing local storefront edits are preserved; do not reset, stash, or overwrite them.

## Next prioritized work
1. **P0:** finish manual checkout/cart verification; never use real card or bank credentials for demo payment.
2. **P1:** browser-check catalog empty/error/loading/retry behavior, dynamic categories, and responsive navigation.
3. **P1:** finish manual account/order verification, then continue the end-to-end shopper journey and UI interaction coverage.
4. **P1:** add reliable UI interaction tests and complete shopper journey tests.
5. **P2:** accessibility pass, image/error polish, and bundle splitting.
6. **Blocked launch gate:** owner-supplied business/legal details and an approved real payment provider; do not invent values.

## Latest automated verification (2026-12-11)
- Server/client TypeScript checks: passed.
- Backend tests: 157 passed, 0 failed.
- Storefront regression tests: 23 passed, 0 failed.
- React interaction tests: 49 passed, 0 failed, including 8 AuthProvider lifecycle tests, 8 ProtectedRoute tests, and 18 admin policy tests.
- Production build: passed; largest client chunk 380.42 kB minified (gzip 122.71 kB), down from the original 557.75 kB and below the 500 kB warning threshold. Two non-fatal Zod annotation warnings remain.
- `git diff --check`: passed; manual browser/network-failure checks remain.

## Related backend backlog (`TASKS.md`)
DS-36 integer-cent money migration; DS-40 CJ webhook idempotency; DS-41 persistent order history; DS-42 shared rate limits; DS-43 legacy script/security cleanup; DS-44 remove fake order images; DS-45 cancel unpaid orders; DS-46 refresh spreadsheet tracker. Storefront work does not mark these complete.

## Verification log
| Date | Phase | Work | Evidence | Status |
|---|---|---|---|---|
| 2026-12-11 | 5 | Harden AuthProvider session lifecycle and cross-tab logout synchronization. | 8 new AuthProvider tests cover orphaned profile cleanup, server profile refresh, malformed profile, rejected 401, transient network outage, logout during pending verification, cross-tab logout, and explicit login/logout state. Full suite: 156 backend + 23 storefront + 49 React tests pass; root type-check and production build pass; git diff --check passes. Server-side JWT revocation remains a separate backlog item; manual browser checks remain. | Testing |
| 2026-12-11 | 5 | Add persistent JWT revocation and remove stale active-account caching. | Added AdminUser.tokenVersion migration (not applied), authenticated /api/auth/logout endpoint, logout integration, password-change invalidation, per-request database role/active checks, and token-version checks for access and pending OTP/2FA setup challenges. Full suite: 157 backend + 23 storefront + 49 React tests pass; root type-check, production build, and git diff --check pass. Largest client chunk 380.42 kB minified (gzip 122.71 kB). Manual browser/session checks and database migration remain. | Testing |
| 2026-12-11 | 1/5 | Apply existing design tokens to shared UI primitives for consistent controls, cards, badges, and dialogs. | Button, Card, Badge, Input, Select, Dialog, and ConfirmDialog updated; all 157 backend + 23 storefront + 49 React tests pass; root type-check, production build, and git diff --check pass. Largest JS chunk remains 380.42 kB minified (gzip 122.71 kB). Manual visual review at desktop/tablet/mobile widths remains. | Testing |
| 2026-12-11 | 5 | Harden admin authorization, session loading, and login return paths. | Guard allows only staff roles; login destinations are same-origin /admin paths; API errors preserve HTTP status for expired-session clearing. Full suite: 156 backend + 23 storefront + 49 React tests pass; type-check/build pass; git diff --check pass. Manual browser/session checks remain. | Testing |
| 2026-12-10 | 0 | Repository/checkout audit and roadmap. | Clean worktree before edits. | Completed |
| 2026-12-10 | 1 | Demo checkout integration, server-price gate, pending-order fingerprint, truthful payment disclosures. | 149 server tests + 8 storefront regression tests pass; root type-check, lint script, and production build pass. Manual browser verification remains. | Testing |
| 2026-12-10 | 2 | Variant availability, fresh product data, catalog retry, and URL query validation. | 149 server tests + 8 storefront regression tests pass; root type-check, lint script, and production build pass. Manual catalog/quick-view verification remains. | Testing |
| 2026-12-10 | 3 | Live category metadata, responsive navigation, and shared stock-availability checks across product cards, quick view, and hero spotlight. | Root type-check, 149 server tests, 10 storefront tests, and production build pass. Manual desktop/mobile checks remain. Bundle warning: 555.73 kB minified. | Testing |
| 2026-12-10 | 1 | Policy route/content verification. | 5 policy routes, aliases, and footer links passed; 5 owner-supplied details remain unfilled. | Completed; launch details blocked |
| 2026-12-11 | 2/5 | Add route-level lazy-loading smoke tests for key storefront and admin entry points. | 5 route smoke tests pass for home, shop, parameterized product detail, admin login, and admin dashboard with lazy layouts; full React suite 15 tests passes. Root test suite, type-check, production build, and git diff --check pass. Largest chunk remains 379.00 kB minified (gzip 122.24 kB). Browser/network waterfall checks pending. | Testing |
| 2026-12-11 | 2/5 | Split storefront layout, home, catalog, and product-detail routes into on-demand chunks to reduce initial JavaScript. | Largest minified chunk reduced from 557.75 kB to 379.00 kB (gzip 122.24 kB); no Vite chunk-size warning. Full suite 156 backend + 23 storefront + 15 React interaction tests passes; root type-check, production build, and git diff --check pass. Two non-fatal Zod annotation warnings remain. Browser/network waterfall checks pending. | Testing |
| 2026-12-11 | 1/3/5 | Checkout shipping-data normalization and cart dialog accessibility hardening. | 156 backend tests + 23 storefront tests; type-check and production build pass. Manual keyboard/browser checks remain. | Testing |
| 2026-12-11 | 1/5 | Add React interaction test infrastructure and cart/checkout UI coverage. | 10 React interaction tests cover cart dialog visibility, backdrop and close controls, focus trapping/escape, and server-price/submission guards. Full suite: 156 backend + 23 Node storefront + 10 React interaction tests pass; root type-check, production build, and git diff --check pass; client npm audit reports 0 vulnerabilities. Performance follow-up subsequently reduced the largest chunk to 379.00 kB; two non-fatal Zod annotation warnings remain. Manual browser/device checks remain. | Testing |
| 2026-12-10 | 4 | Customer login/session resilience, order response validation/filtering, tracking field mapping, and safe reorder matching. | 156 backend tests + 18 storefront tests; root type-check and production build pass. Manual account/order checks remain. | Testing |

## Manual verification still required

Run the app locally with the existing development environment and verify:
1. Add a product, open the cart, and wait for server price verification.
2. Change quantity or variant; confirm the displayed server price refreshes and checkout is disabled while refreshing.
3. Continue to checkout, enter valid shipping details, and confirm the demo payment page opens.
4. Test failed and cancelled outcomes; confirm the order remains unpaid and can be retried.
5. Test successful outcome; confirm the order is marked paid and the cart/pending-order cache are cleared.
6. In a production build, confirm demo and legacy payment-return routes redirect to the payment-availability page.
7. Open /admin/orders/42 in a private window; after staff login, confirm the exact requested route is restored.
8. Confirm customer and unknown-role accounts cannot open /admin; confirm all three staff roles can.
9. Logout and verify admin access is blocked; deactivate a test staff account and verify its rejected session is cleared.
10. Simulate a temporary API outage separately and confirm it does not erase a still-valid local session.

Do not enter real card or bank credentials. These checks are required before Phase 1 can be marked Completed.

## Phase 2 manual verification still required

1. Open the catalog with invalid query values; confirm safe defaults and no broken page state.
2. Test search, category, price, sort, page-size, and pagination; confirm the URL follows the selected state.
3. Open a product whose variants are all sold out; confirm every purchase entry point is disabled.
4. Open quick view; confirm stock/options load before Add to Cart becomes available.
5. Try unavailable color/size combinations; confirm they are disabled and valid selections update price, SKU, and image.
6. Trigger a catalog or product error and use Retry; confirm it performs a fresh request rather than reusing stale cached data.

## Commit convention
Use Conventional Commits describing delivered work, e.g. `fix: connect checkout to demo payment flow`, `fix: verify cart totals before checkout`, `style: improve responsive catalog`, `test: cover checkout interactions`. No generic merge messages. Do not push to `main` or deploy without approval.


## Phase 3 manual verification

1. Open the homepage and confirm the category chips match the live catalog categories.
2. Select a category in the hero and confirm the product list and active label match it.
3. Open the catalog and confirm the sidebar categories use the same names and IDs.
4. Open the footer and confirm category links point to the corresponding catalog filters.
5. At a narrow viewport, open the mobile menu, scroll it, navigate to another route, submit a search, and press Escape; confirm it closes and does not overflow the screen.
6. Check the menu toggle's expanded state and verify the mobile menu is announced as a navigation landmark.
7. Check products with all variants sold out, mixed stock, and missing inventory; only fully sold-out variants should block purchase.

These checks require browser interaction. Do not mark Phase 3 Completed until they pass.

## Phase 4 manual verification

1. Sign in and register with a test customer account; confirm the user returns to the page they originally requested.
2. Confirm invalid or external redirect destinations fall back to the customer portal, never an admin route or external site.
3. Refresh the page while signed in; confirm the session is retained when the API is temporarily unavailable and cleared when the server rejects the session.
4. Open My Orders; distinguish a genuine empty order list from a failed/malformed API response, and test the retry action.
5. Test All, Awaiting Payment, On Hold, In Progress, Shipped, Delivered, Needs Attention, Refunded, and Cancelled filters.
6. Open tracking links and confirm the carrier-specific URL uses the tracking company returned by the API.
7. Use Buy Again on a product with multiple variants; confirm it selects the exact SKU/variant and refuses an unavailable or unmatched item.
8. Save a product before signing in; confirm it remains pending if the sync request fails and is removed only after a successful sync.
9. Update the customer display name and change password with valid and invalid inputs; confirm server errors are visible and values are not silently discarded.

Use test accounts and test orders only. These checks require browser interaction; do not mark Phase 4 Completed until they pass.
## Phase 1/3 checkout accessibility manual checks

1. Open the cart using keyboard only; confirm focus moves into the drawer and does not move behind it with Tab or Shift+Tab.
2. Confirm the page behind the drawer cannot be tabbed to or activated while it is open.
3. Confirm Escape and the close button both close the drawer, restore page scrolling, and return focus to the opener.
4. Open checkout within the drawer and verify every shipping field has a visible label, validation errors are announced, and the primary action remains unavailable until server pricing is verified.
5. Repeat at narrow mobile width and with a screen reader; verify the dialog name and modal state are announced.
