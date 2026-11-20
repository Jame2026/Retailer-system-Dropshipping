# Retailer Dropshipping Automation System

Fullstack automated dropshipping operations platform. The API is written in
**Rust (Axum + sqlx + PostgreSQL)** and the dashboard is a **SolidJS + TypeScript**
client under `client/`, bundled with **Rollup** (no Vite).

The legacy Node/Express server that used to live in `server/` (Prisma + tsx) has
been removed. `backend/` is the only backend: it keeps the same HTTP contract,
the same environment variable names, and runs on the same port.

- **API**: `http://localhost:4000` (health check at `/health`)
- **Client**: `http://localhost:3001` (already pointed at port 4000)
- **PostgreSQL**: `127.0.0.1:5432`, database `retailer_backend`

---

## Prerequisites

- **Rust** (stable toolchain via [rustup](https://rustup.rs)). The locked
  dependencies require Rust 1.89 or newer.
- **Node.js 20+** and npm (root scripts and the client).
- **PostgreSQL**. The repository ships a portable Windows server build under
  `tools/db/pg` with a local data directory in `tools/db/pgdata`; an external
  PostgreSQL server works too. Client tools (`psql`, `createdb`) are not
  bundled with it.
- The DB scripts run through Node (`tools/db/db.mjs`), so they work from
  PowerShell, cmd and Git Bash. If a PostgreSQL server is already listening on
  the target port, `npm run db:start` reuses it instead of starting another one.

Cargo is not installed globally by the npm scripts, so make sure `cargo` is on
`PATH` (`export PATH="$HOME/.cargo/bin:$PATH"` for a rustup install).

---

## Quick Start

```bash
# 1. Root tooling + client dependencies
npm run install:all

# 2. Start the local PostgreSQL cluster (idempotent)
npm run db:start

# 3. Create the database once (skip if it already exists). The bundled
#    tools/db/pg build contains the server only, so use any PostgreSQL client.
psql "postgresql://postgres:postgres@127.0.0.1:5432/postgres" \
  -c "CREATE DATABASE retailer_backend;"

# 4. Configure the backend (edit secrets as needed)
cp backend/.env.example backend/.env

# 5. Apply migrations and seed admins, SKU mappings, and a sample order
npm run seed

# 6. PostgreSQL + API + client
#    (If the API cannot see backend/.env from the repo root, use the
#     two-terminal flow in the note below.)
npm run dev
```

`npm run seed` applies any pending sqlx migrations and is safe to run again.
The API also applies migrations on boot, so an already-seeded database can be
started without re-seeding.

> **Environment file.** The `seed` and `set-password` binaries load
> `backend/.env` even when invoked from the repository root. The API loads
> `.env` from its working directory, so start it from `backend/` when you are
> not exporting the variables yourself:
>
> ```bash
> npm run db:start
> (cd backend && cargo run)          # terminal 1 — reads backend/.env
> npm run dev --prefix client        # terminal 2 — dashboard on :3001
> ```
>
> `npm run dev` works as-is when the variables are already exported in the
> shell (for example, in CI or a container).

### Root commands

| Command | Action |
| :--- | :--- |
| `npm run dev` | PostgreSQL + API (`:4000`) + client (`:3001`) |
| `npm run dev:app` | API + client (assumes PostgreSQL is already running) |
| `npm run db:start` | Start the bundled PostgreSQL cluster |
| `npm run db:stop` | Stop the bundled PostgreSQL cluster |
| `npm run backend:dev` | Run the API in debug mode |
| `npm run backend:build` | Build the API in release mode |
| `npm run backend:test` | Run the Rust test suite |
| `npm run backend:lint` | `cargo fmt --check` + `cargo clippy -D warnings` |
| `npm run seed` | Seed admins, SKU mappings, and the sample order |
| `npm run set-password -- <email> <password> [role] [name]` | Create or update an admin |
| `npm run build` | Release backend + client production build |
| `npm run start` | Release backend + client preview |
| `npm run test` | Alias for `backend:test` |
| `npm run lines` | Code-line report for client + backend sources |

---

## Seed Accounts

All accounts are created by `npm run seed` with bcrypt cost 10.

| Email | Password | Role | Name |
| :--- | :--- | :--- | :--- |
| `battambangprogrammer@gmail.com` | `admin123` | `superadmin` | James Admin |
| `admin@retailer-system.com` | `admin123` | `superadmin` | Lead Superadmin |
| `operator@retailer-system.com` | `operator123` | `operator` | Fulfillment Operator |
| `support@retailer-system.com` | `support123` | `support` | Support Specialist |

The seed is idempotent: admins are upserted by email, SKU mappings by
`storeSku`, and the sample order by `shopifyOrderId`. On a re-run the primary
admin keeps its existing password; the other three are reset to the passwords
above.

> Change these credentials outside local development. Use
> `npm run set-password` to manage accounts without reseeding.

---

## Environment Variables

`backend/.env.example` is the authoritative list. Names and defaults match the
retired Node server.

| Group | Variables |
| :--- | :--- |
| HTTP | `APP_HOST`, `PORT` (4000), optional `APP_PORT` override, `NODE_ENV`, `APP_URL` |
| Database | `DATABASE_URL` (`retailer_backend`), optional `DIRECT_URL`, `SKIP_DB` |
| Auth | `JWT_SECRET` (min 8 chars), `JWT_EXPIRES_IN` (default `7d`), `AUTH_REQUIRE_OTP` |
| OTP | `OTP_ISSUER`, `OTP_LENGTH`, `OTP_STEP_SECONDS`, `OTP_WINDOW_STEPS`, `OTP_SESSION_TTL_MINUTES` |
| Rate limits | `RATE_LIMIT_API_*`, `RATE_LIMIT_LOGIN_*`, `RATE_LIMIT_OTP_*` |
| Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Suppliers | `CJ_API_EMAIL`, `CJ_API_KEY` (blank = sandbox), `CJ_BASE_URL`, `ZENDROP_API_KEY`, `ZENDROP_BASE_URL` |
| Ordering | `HOLD_BUFFER_HOURS`, `DEFAULT_MARKUP_MULTIPLIER`, `DEFAULT_SHIPPING_BUFFER_USD` |
| Memory store | `MEMORY_ROOT`, `MEMORY_DB`, `MEMORY_ADMIN_TOKEN`, `MEMORY_MAX_BODY_BYTES` |
| Logging | `RUST_LOG` (default `backend=info,tower_http=info`) |

The client keeps its own `client/.env`. `VITE_API_BASE_URL`, `VITE_APP_NAME` and
`VITE_GOOGLE_CLIENT_ID` are inlined at build time by `rollup.config.js` (the
`VITE_` prefix is historical); when `VITE_GOOGLE_CLIENT_ID` is unset the Google
button is hidden. The backend answers `503` for Google sign-in when
`GOOGLE_CLIENT_ID` is unset.

---

## API Surface

| Prefix | Purpose |
| :--- | :--- |
| `GET /health` | Liveness probe |
| `/api/auth/*` | Password login, OTP verification, 2FA setup/enable/disable, Google sign-in, session profile, avatar, change password, dynamic security settings |
| `/api/orders/*` | Order list/detail, manual override; CJ webhook at `POST /webhooks/cj` |
| `/api/catalog/*` | SKU mappings and calculated pricing |
| `/api/sourcing/*` | Supplier sourcing requests |
| `/api/shipping/*` | Shipping quotes and address normalization |
| `/api/coupons/*` | Coupons |
| `/api/reviews/*` | Reviews |
| `/api/memory/*` | Durable Markdown memory store: health, CRUD, reindex |

The OpenAPI description lives in `backend/docs/api-spec.yaml`.

Background jobs (hold-buffer release, order sync, inventory sync, tracking
sync, billing retry) run inside the API process, replacing the old Node worker.

---

## Testing and Quality

```bash
# Rust unit/integration tests
npm run backend:test
# or: cargo test --manifest-path backend/Cargo.toml

# Formatting + clippy (warnings are errors)
npm run backend:lint

# Client type check
npm run type-check --prefix client
```

The suite runs against temporary SQLite databases and does not require a
running PostgreSQL instance or touch the development database.

---

## Docker

The image runs the API and its in-process jobs; there is no separate worker.

```bash
docker build -t retailer-backend backend

docker run --rm -p 4000:4000 \
  -e DATABASE_URL=postgresql://postgres:postgres@host.docker.internal:5432/retailer_backend \
  -e JWT_SECRET=change-me-at-least-8-chars \
  -v retailer-memory:/data \
  retailer-backend
```

`MEMORY_ROOT=/data/memory` and `MEMORY_DB=/data/memory.db` are baked into the
image and persisted on the `/data` volume. Point `DATABASE_URL` at an external
PostgreSQL instance; migrations run automatically on start.
