# Dropship project – instructions for Claude Code

A single-store dropshipping site (like a small Shopify): products come from CJ Dropshipping,
customers pay with Stripe Checkout, and paid orders are placed with CJ automatically.

## Work from TASKS.md
- `TASKS.md` is the task list. Work in the critical-path order listed at its top unless I say otherwise.
- Before starting a task, mark it `[~]`. When its "Done when" criteria are met and verified, mark it `[x]`.
- Mark `[!]` with a one-line reason if blocked (e.g. missing API key).
- Don't start a task whose "after" dependencies aren't done without asking.

## Stack
- Node.js 22 + TypeScript (strict, ESM, `module: NodeNext` – import local files with `.js` extension)
- Express 5, PostgreSQL via `pg` (no ORM), plain SQL migrations in `migrations/NNN_name.sql`
- Stripe Checkout (hosted page) via the `stripe` package; zod for env and request validation
- Config is loaded and validated in `src/config.ts`; the DB pool and `withTx` helper are in `src/db.ts`

## Planned layout
```
src/
  config.ts  db.ts  migrate.ts  app.ts  server.ts
  cj/client.ts          CJ API client (token, 1 req/sec rate limit, retries)
  services/             catalog, pricing, shipping, cart, orders, payments, fulfilment
  routes/               store (public API), admin, webhooks
  jobs/worker.ts        fulfilment retries + tracking sync
migrations/
```

## Rules that must not be broken
- Money is stored as integer cents. Never use floats for totals.
- Prices and totals are always recalculated on the server from the database, never trusted from the browser.
- Only the verified Stripe webhook may mark an order `paid`. The success page only reads status.
- Verify the webhook with the raw request body (`express.raw`) and `STRIPE_WEBHOOK_SECRET`.
- Store every Stripe event id in `webhook_events`; ignore duplicates.
- Check the paid amount and currency against the order before marking it paid.
- Place the CJ order only after the order is `paid`; failures retry with backoff and alert admin.
- Order status changes go through one function that checks allowed transitions and logs history.
- Secrets only in `.env` (never committed); `.env.example` lists every variable.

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

## Commands
- `npm run dev` – run with reload
- `npm run migrate` – apply migrations
- `npm run typecheck` – must pass before marking a task done
- Test webhooks locally: `stripe listen --forward-to localhost:3000/webhooks/stripe`
