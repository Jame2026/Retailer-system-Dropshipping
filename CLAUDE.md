# Dropship project – instructions for Claude Code

A single-store dropshipping site (like a small Shopify): products come from CJ Dropshipping,
customers pay with Stripe Checkout (not built yet: DS-15 to DS-21), and paid orders are placed
with CJ automatically.

## Shared with other AI sessions
- Other AI sessions and tools work on this project too. Follow "Multi-Session Handoff" in `AGENTS.md`:
  read `.agents/HANDOFF.md` first, claim your files, log progress there after each meaningful step,
  re-read it before each new task and before committing, and write a handoff entry when you stop.

## Work from TASKS.md
- `TASKS.md` is the task list. Work in the critical-path order listed at its top unless I say otherwise.
- Before starting a task, mark it `[~]`. When its "Done when" criteria are met and verified, mark it `[x]`.
- Mark `[!]` with a one-line reason if blocked (e.g. missing API key).
- Don't start a task whose "after" dependencies aren't done without asking.
- Before changing anything, read the real files (and research the topic). Do not guess. See `AGENTS.md` and `.agents/MEMORY.md`.

## Stack (as built)
- Node.js 22 + TypeScript (strict, ESM, `module: NodeNext` – import local files with `.js` extension)
- Express 4.21, PostgreSQL via Prisma (`server/prisma/schema.prisma`, migrations in `server/prisma/migrations/`)
- zod for env and request validation, pino for logs, node-cron for background jobs
- Client: React + Vite (`client/`)
- Stripe Checkout (hosted page) via the `stripe` package – planned, not installed yet

## Layout (server/)
```
app.ts server.ts worker.ts   Express app, API entry, background worker entry
config/                      env.ts (validated settings), secrets.ts
routes/ controllers/         routes only wire; controllers validate input and call services
services/                    business rules: cart, checkout, orders, pricing, auth
integrations/cj/             CJ API client (token, 1 req/sec limit, retries, sandbox mode)
jobs/                        hold buffer, tracking sync, billing retry
middleware/ utils/ tests/
```
## Rules that must not be broken
- Money is integer cents. Known gap: the database still uses `Float` (DS-36). New code must do its math in cents.
- Prices and totals are always recalculated on the server from the database, never trusted from the browser.
- Only a verified payment may move an order out of `PENDING_PAYMENT`, and only through `markOrderPaid()`. The success page only reads status.
- Verify the Stripe webhook with the raw request body and `STRIPE_WEBHOOK_SECRET` (planned, DS-17).
- Save every webhook event id and ignore repeats (Stripe: DS-17, CJ: DS-40).
- Check the paid amount and currency against the order before marking it paid.
- Place the CJ order only after the order is paid. Failures retry with backoff and alert the admin. An unclear supplier answer goes to `MANUAL_REVIEW` and is never retried automatically.
- Order status changes go through `server/services/order.stateMachine.ts`, which checks allowed moves. Stored history is DS-41.
- Customers never see supplier cost, supplier IDs or internal notes. Every customer-facing order reply goes through `toCustomerOrder()` (`server/utils/orderView.ts`).
- Roles are read from the database on every request, not from the token. Only HS256 tokens are accepted.
- Secrets only in `.env` (never committed); `.env.example` lists every variable. In production `JWT_SECRET` must be 32+ random characters.
- Public routes that create or price orders are rate limited. `TRUST_PROXY` must equal the real number of proxies in front of the API.
- Max 200 non-empty lines per code file (`npm run lines`).
## CJ API notes (API 2.0, base `https://developers.cjdropshipping.com/api2.0/v1`)
- Auth: `POST /authentication/getAccessToken` with `{ "apiKey": "..." }`; send the token in the `CJ-Access-Token` header. Tokens last about 180 days; refresh with the refresh token.
- Rate limit: 1 request per second.
- Search: `GET /product/listV2?keyWord=&page=&size=` → `data.content[].productList[]`
- Detail: `GET /product/query?pid=` → `variants[]` with `vid`, `variantSellPrice`, `variantKey`, `variantImage`, `inventories[]`
- Freight: `POST /logistic/freightCalculate` `{ startCountryCode, endCountryCode, products:[{vid, quantity}] }` → `logisticName`, `logisticPrice` (USD), `logisticAging`
- Create order: `POST /shopping/order/createOrderV2` (needs `orderNumber`, shipping fields, `logisticName`, `fromCountryCode`, `products[{vid, quantity}]`; `payType=3` = create unpaid)
- Pay: `POST /shopping/pay/payBalance` `{ orderId }`
- Order detail: `GET /shopping/order/getOrderDetail?orderId=` → `orderStatus`, `trackNumber`, `logisticName`
- Tracking: `GET /logistic/trackInfo?trackNumber=`

## Commands (run from the repo root)
- `npm run dev` – database, API (4000), store, admin and worker together
- `npm run type-check`, `npm run lines`, `npm test` – all three must pass before marking a task done
- `npm run prisma:generate` after any change to `schema.prisma`; `npm run prisma:migrate` to create a migration
- Test webhooks locally: `stripe listen --forward-to localhost:4000/webhooks/stripe`