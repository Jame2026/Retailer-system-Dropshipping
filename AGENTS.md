# AGENTS.md

## Project

- Fullstack Retailer Dropshipping Automation System with CJ Dropshipping API 2.0 integration, 6-hour hold buffer worker, dynamic pricing rules, and React/Vite storefront + admin dashboard.

## Persistent Context & Memory (Read First)

Whenever starting a new session or needing project context, read:

- `.agents/HANDOFF.md` — **Read first.** What other AI sessions are doing now and what they did last (see "Multi-Session Handoff" below).
- `.agents/MEMORY.md` — Architecture map, ports, env variables, CJ integration details, seeded dev accounts, and known gotchas.
- `.agents/TASKS.md` — Current environment state, recent work log, and open backlog.
- `.agents/DECISIONS.md` — Architecture Decision Records (ADRs) explaining *why* core design choices exist.
- `.agents/rules/verify-before-change.md` — Mandatory rule: verify actual project files, schemas, endpoints, and runtime before changing anything (never guess or predict).
- `.agents/rules/new-feature-structure.md` — Separate-file layout required for every new backend/frontend feature.
- `.agents/skills/` — On-demand workflows:
  - `dev-run-and-verify` — Running the stack, Prisma generation, type-checks, line-count check, tests, and UI verification.
  - `cj-dropshipping-ops` — CJ API 2.0 troubleshooting (`1600014`, rate limits, key rotation, sandbox mode).
  - `scaffold-feature` — Adding backend modules (`make:all`), Prisma models, routes, and frontend pages.

Keep `.agents/MEMORY.md` and `.agents/TASKS.md` updated when completing significant tasks, changing architecture, or discovering new caveats. Never write secrets, passwords, or API keys into tracked markdown files.

After the context above, follow [MasterPrompt](AI-WORKSPACE/MasterPrompt.md) for task routing. Skip documents already read in this session.

## Multi-Session Handoff (Several AIs, One Project)

The user switches between AI sessions and tools (Claude Code, Codex, Cursor, others) on this same
project, sometimes running them side by side. `.agents/HANDOFF.md` is the shared board that keeps
them in sync. Every session must follow these rules:

1. **On start**: read `.agents/HANDOFF.md` (active sessions + latest log entries), then run
   `git status` and `git log --oneline -5` to see changes that the log may not mention yet.
2. **Claim before editing**: add a row to "Active sessions" with your tool, task and the
   files or areas you will touch. Do not edit files another active session has claimed; ask the user.
3. **Log as you go**: after each meaningful step (task started or finished, checks run, blocker,
   decision), add a short entry at the top of "Progress log". Do not wait for the end of the session,
   because the user may switch AI at any moment.
4. **Re-read before acting**: read `.agents/HANDOFF.md` again before starting a new task, before
   editing a file you have not touched yet in this session, and before committing, because another
   session may have changed things since you last looked. Re-read a file before editing it.
5. **Hand off when stopping**: write a final entry (did / verified / state / next / uncommitted)
   and remove your row from "Active sessions" or set it to `done`.
6. **Keep the other files in step**: task status still goes in `TASKS.md` (`[~]`, `[x]`, `[!]`), and
   lasting facts go in `.agents/MEMORY.md` / `.agents/DECISIONS.md`. `HANDOFF.md` is the running log.
7. Keep the log short: when it passes about 40 entries, move the older ones into `.agents/TASKS.md`
   "Completed Recently" as one line each. Never write secrets into it.

## Verify Before Changing (Never Guess or Predict)

- **Inspect before touching**: Never guess or predict file paths, Prisma columns/models (`server/prisma/schema.prisma`), Express routes/middlewares (`server/routes/`, `server/validators/`), client service URLs, `.env` keys (`server/config/env.ts`), ports, or command behavior. Always read and verify the real project files first (see `.agents/rules/verify-before-change.md`).
- **Verify after editing**: Confirm changes with real tool runs (`npm run type-check`, `npm run lines`, `npm run test`, `npm run build`, and live probes where applicable) and only report directly observed file contents and command outputs.

## Package Manager

- Use `npm` for this workspace (`package-lock.json`). Run root scripts with `npm run <script>`.

## Commands

```bash
npm run dev              # start DB (5432), API server (4001), Vite client (5173), and worker
npm run dev:app          # start server and client only
npm run build            # build server and client production bundles (dist/ is gitignored)
npm run type-check       # tsc --noEmit on server and client
npm run lint             # alias for tsc --noEmit on server and client
npm run test             # run server test suite (tsx --test tests/**/*.test.ts)
npm run lines            # enforce max 200 non-empty lines per code file (scripts/count-lines.mjs)
npm run prisma:generate  # regenerate Prisma Client after schema.prisma changes
npm run prisma:push      # push Prisma schema to running PostgreSQL
npm run prisma:seed      # seed dev admins, SKU mappings, and sample orders
```

## Architecture & Conventions

- Project: `retailer-system-dropshipping` (`server/` Express + Prisma + PostgreSQL + cron worker; `client/` React + Vite + Tailwind).
- **Hard Rule — Max 200 lines per code file**: Keep every `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, and `.css` source file modular and **at or below 200 non-empty lines** (enforced by `npm run lines`, which fails above 200; `.prisma`/`.sql` schema files warn above 200 and fail above 250). Split large files into focused helpers, hooks, or subcomponents before adding more code.
- Use `.js` extensions in relative ESM TypeScript imports across `server/` and `client/src/`.
- Run `npm run prisma:generate` whenever `server/prisma/schema.prisma` is updated before type-checking or launching.

## Structure & Scalability Rules

- **Strict Layer Separation (Backend)**:
  - `routes/` → define endpoints, rate limiters, and `authAdmin` middleware only.
  - `controllers/` → parse/validate input with Zod (`server/validators/`), call a service, return HTTP responses. Never put raw Prisma queries or business logic in controllers.
  - `services/` → own business logic, DB transactions, and domain rules; keep services stateless so multiple API instances can scale horizontally.
  - `integrations/` → isolate third-party APIs (CJ Dropshipping) behind dedicated clients with rate limiting (`CJRateLimiter`) and caching (`cjMemoryCache`/Redis).
  - `jobs/` → run slow, retryable, or scheduled tasks (hold buffer, tracking sync, billing retries) in `worker.ts`, never blocking HTTP request handlers.
- **Modular Frontend (`client/src/`)**:
  - Put API calls in `services/`, stateful/reusable logic in `hooks/`, global state in `context/`, and split UI pages into small domain components under `components/modules/<domain>/` or `components/storefront/`.
  - Keep customer storefront branding/routes (`mode="storefront"`) strictly separated from admin operations (`mode="admin"`, `/admin/*`).
- **Database Scalability**:
  - Add Prisma indexes (`@@index`) on foreign keys, status filters, and timestamps used by worker/list queries.
  - Always paginate list endpoints (`page`, `limit` with upper bounds) and avoid N+1 queries (use `include` or batched `in` queries).

## Security Rules

- **Input Validation**: Validate every request body, query, and param with Zod (`server/validators/`) before touching services or Prisma. Never spread unvalidated `req.body` into `prisma.*.create/update`.
- **Auth & Authorization**: Protect all admin/mutation endpoints with `authAdmin` (`server/middleware/authAdmin.ts`) and enforce role checks (`superadmin`, `operator`, `support`) on sensitive actions (e.g., `PUT /api/auth/settings`). Never expose admin-only actions on public storefront routes.
- **Rate Limiting & Brute-Force Protection**: Keep `apiLimiter`, login, and OTP rate limiters active on `/api` and `/api/auth` routes.
- **Secrets & Data Protection**:
  - Never hardcode or commit API keys, JWT secrets, passwords, or `.env` values; load via `server/config/env.ts` (Zod-validated).
  - Never leak stack traces, internal SQL errors, password hashes, or `totpSecret` in API responses or logs.
  - Verify webhook HMAC signatures and OAuth ID tokens server-side before trusting payloads.
- **Pricing & Order Integrity**: Never trust client-submitted product costs, wholesale prices, or supplier IDs when dispatching—resolve authoritative SKU mappings and pricing rules server-side.

## System Reliability & Quality Gate

- **Idempotency & Safe Failures**:
  - Deduplicate order/webhook ingestion by external ID (`externalOrderId`).
  - Retry transient supplier/network errors with bounded backoff and fall back to `MANUAL_REVIEW` or `FAILED_BILLING`—never silently drop orders or fake success on failed API calls.
- **Observability**: Use the structured Pino logger (`server/utils/logger.ts`) with contextual IDs (`orderId`, `openId`) and explicit error reasons.
- **Required Checks Before Finishing Any Change**:
  1. `npm run type-check` (zero TypeScript errors on `server` and `client`)
  2. `npm run lines` (every code file ≤ 200 non-empty lines)
  3. `npm run test` (and `npm run build` for release/structural changes)
  4. Update `.agents/TASKS.md` (and `.agents/MEMORY.md` / `.agents/DECISIONS.md` if architecture changed).

## Comment Style

- Never place comments on the first two lines of a source file; start with imports or declarations.
- Prefer concise section headings such as `// ── Constants ──` or a three-line banner for major sections so files remain easy to scan.
- Use JSDoc blocks only when an API, intent, edge case, or constraint needs explanation; do not restate the code.

## Caveats

- No Prettier/ESLint config — `npm run lint` runs `tsc --noEmit`; check formatting manually against surrounding code.
- `dist/` and `.pgdata/` are ignored; build before production launch (`npm run build`).
- If `npm run test` runs inside a restricted Windows sandbox, `server/tests/e2e/googleAuthE2e.test.ts` fails with `EACCES` on `127.0.0.1` loopback binding; run outside sandbox to verify E2E HTTP tests.

## Boundaries

- Prefer existing local patterns and helper APIs before adding new abstractions.
- Keep generated, packaged, and runtime asset boundaries intact; do not move files across host/webview ownership without updating build and packaging config.
