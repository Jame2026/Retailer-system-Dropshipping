# New Feature File Separation Rule

Whenever implementing a **new feature** (or extending an existing module with new capabilities), always create **dedicated separate files** for the feature instead of adding large blocks of code into existing files.

## 1. Backend File Layout (`server/`)

For a new feature `<feature>` (or run `npm run make:all <feature>` to bootstrap service/controller/route):

1. `server/validators/<feature>.validator.ts` — Zod schemas for params, query, and body validation.
2. `server/types/<feature>.types.ts` — Feature interfaces/DTOs (when shared across layers).
3. `server/services/<feature>.service.ts` — Stateless business logic & Prisma transactions (split helpers into `<feature>.helpers.ts` before approaching 200 lines).
4. `server/controllers/<feature>.controller.ts` — Request parsing, Zod validation, calling service, returning HTTP status.
5. `server/routes/api/<feature>.routes.ts` — Route definitions, rate limiters, and `authAdmin` middleware.
6. `server/tests/<feature>.test.ts` — Unit/integration tests for the new feature.
7. **Minimal wiring only**: Register `router.use('/api/<feature>', ...)` in `server/routes/index.ts` (and add Prisma model in `server/prisma/schema.prisma` if needed).

## 2. Frontend File Layout (`client/src/`)

For a new UI feature `<feature>`:

1. `client/src/types/<feature>.types.ts` — TypeScript response and form types.
2. `client/src/services/<feature>Service.ts` — API calls via `api.client.ts`.
3. `client/src/hooks/use<Feature>.ts` — Stateful data fetching, pagination, and actions.
4. `client/src/components/modules/<feature>/` (or `client/src/components/storefront/` for customer-facing features):
   - Keep tables, forms, modals, filters, and cards in **separate component files** (one responsibility per file).
5. `client/src/pages/<Feature>Page.tsx` (or `pages/storefront/<Feature>Page.tsx`) — Thin page container composing the feature hook and subcomponents.
6. **Minimal wiring only**: Add the `<Route>` in `client/src/App.tsx` and nav entry in `Sidebar.tsx` / `StoreHeader.tsx`.

## 3. Splitting Rule

- Every code file must remain **≤ 200 non-empty lines** (`npm run lines`).
- If an existing file is already ≥ 150 lines, do **not** add new feature logic to it — extract a new helper, hook, or subcomponent file instead.
