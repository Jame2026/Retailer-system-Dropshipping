# Running with Docker

This stack runs four containers:

| Service | What it is | Host URL |
| :--- | :--- | :--- |
| `db` | PostgreSQL 18 | `localhost:5435` (dev only) |
| `api` | Express API | `http://localhost:4100` |
| `worker` | 6-hour hold buffer, tracking sync, billing retries | — |
| `web` | Storefront + admin (nginx, static build) | `http://localhost:8080` |

Ports are configurable via `.env` (`API_PORT`, `WEB_PORT`, `DB_PORT`). The
defaults avoid `3000/3001/4000/5432/5433`, which other local projects use.

---

## 1. Configure

```cmd
copy .env.docker.example .env
```

Then edit `.env` and set at minimum:

- `DB_PASSWORD` — any strong password
- `JWT_SECRET` — generate one:
  ```cmd
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
- `CJ_API_KEY` — leave **empty** for the offline sandbox, or paste your real key.
  A key starting with `sample_` or `dev_` also forces sandbox mode.

`.env` is git-ignored. Never commit it.

### Database variables

The connection is described by flat variables, not a single URL:

```env
DB_HOST=localhost
DB_PORT=5435
DB_USER=postgres
DB_PASSWORD=change-me-strong-password
DB_NAME=retailer_dropshipping
DB_SSLMODE=disable
DB_MAX_OPEN_CONNS=20
DB_MAX_IDLE_CONNS=10
DB_CONN_MAX_LIFETIME=30m
```

`DATABASE_URL` is **derived** from these by `server/config/env.ts` (application)
and `server/prisma.config.ts` (Prisma CLI). You never need to write it by hand.
Setting `DATABASE_URL` explicitly still wins, which is how you point at a hosted
pooler (Supabase/Neon) without touching anything else.

Inside Docker, `DB_HOST` is `db` and `DB_PORT` is `5432` — Compose overrides those
two automatically. `DB_PORT` in `.env` is only the port published on your machine.
---

## 2. Create the database

The database is created automatically by the `postgres` image on first start,
using `POSTGRES_DB` (`retailer_dropshipping`) and `POSTGRES_USER`/`POSTGRES_PASSWORD`.

```cmd
docker compose up -d db
docker compose ps
```

`docker compose ps` should show `db` as `healthy`. The data lives in the
`retailer-dropshipping_db_data` named volume, so it survives `docker compose down`
and container rebuilds.

To confirm the database exists:

```cmd
docker compose exec db psql -U postgres -lqt
```

---

## 3. Migrate

The `api` container applies migrations automatically on start
(`prisma migrate deploy` in the entrypoint), so a normal start is enough:

```cmd
docker compose up -d --build
```

You should see this in the API logs:

```cmd
docker compose logs api
```

```
Applying Prisma migrations to postgresql://postgres:***@db:5432/retailer_dropshipping ...
5 migrations found in prisma/migrations
The following migration(s) have been applied:
...
🚀 Retailer Dropshipping Server running on port 4000
```

To run migrations by hand (for example against an existing database):

```cmd
docker compose run --rm api node node_modules/prisma/build/index.js migrate deploy --schema prisma/schema.prisma
```

Check migration state:

```cmd
npx prisma migrate status
```

The first 4 migrations in this repo describe the schema that already existed in
the embedded dev database, so if you are **reusing that database** they are
already reflected. Use `prisma migrate resolve --applied <name>` for each before
`migrate deploy`, otherwise Prisma will try to recreate existing tables.

> The repo also gained `20261206091500_add_customer_and_saved_product` while
> containerising it: `Order.customerId` and the `SavedProduct` table had been
> created with `prisma db push` and were missing from migration history, which
> made `prisma migrate deploy` on a fresh database produce a schema the seed code
> could not use (`P2022: The column Order.customerId does not exist`).

---

## 4. Seed (optional)

Set `RUN_SEED=true` in `.env` for the first start. The entrypoint then runs
`node dist/prisma/seed.js`, creating:

| Email | Password | Role |
| :--- | :--- | :--- |
| `admin@retailer-system.com` | `admin123` | superadmin |
| `battambangprogrammer@gmail.com` | `admin123` | superadmin |
| `operator@retailer-system.com` | `operator123` | operator |
| `support@retailer-system.com` | `support123` | support |

**Change these passwords before exposing the app anywhere.** Set
`RUN_SEED=false` afterwards so restarts do not re-seed.

---

## 5. Verify

```cmd
curl http://localhost:4100/health
curl -o NUL -w "%{http_code}\n" http://localhost:8080/
```

- `http://localhost:4100/health` → `{"status":"healthy",...,"service":"Retailer Dropshipping Backend"}`
- `http://localhost:8080/` → `200` (storefront)
- `http://localhost:8080/admin/login` → admin login

Then log in at `http://localhost:8080/admin/login` with a seeded account.

---

## Common commands

```cmd
docker compose ps                       # container status + health
docker compose logs -f api              # follow API logs
docker compose logs -f worker           # follow worker logs
docker compose exec api sh              # shell inside the API container
docker compose exec db psql -U postgres -d retailer_dropshipping
docker compose restart api
docker compose down                     # stop, keep the database volume
docker compose down -v                  # stop AND delete all database data
```

---

## Rebuilding after code changes

The images copy source at build time, so changes need a rebuild:

```cmd
docker compose up -d --build
```

If you only change `server/` code, `docker compose build api worker` is enough.
If you change any `VITE_*` value, rebuild `web` — Vite bakes those in at build
time, they cannot be changed at runtime.

---

## Connecting from Windows (DBeaver, pgAdmin, psql)

`docker-compose.override.yml` publishes the database on `localhost:5435`.
Without it the database is reachable only from other containers.

| Field | Value |
| :--- | :--- |
| Host | `localhost` |
| Port | `5435` (`DB_PORT`) |
| Database | `retailer_dropshipping` |
| User | `postgres` |
| Password | `POSTGRES_PASSWORD` from `.env` |

To hide the database from the host, delete `docker-compose.override.yml`.

> Do **not** connect to `127.0.0.1:5433` — that port belongs to the
> `scholarbot-db` Docker container, a different project.

---

## Troubleshooting

**`api` exits: `JWT_SECRET` is required**
Set `JWT_SECRET` in `.env`; Compose refuses to start without it.

**`api` exits: `CJ_API_KEY is required`**
`server/config/env.ts` requires a non-empty value. The compose file defaults it to
`dev_sandbox`, which routes every CJ call to the offline sandbox. Set a real key in
`.env` to hit the live API.

**`db` restarts with `in 18+, these Docker images are configured to store database data in...`**
`postgres:18` moved its data directory. The volume must mount `/var/lib/postgresql`,
not `/var/lib/postgresql/data`. The compose file already does this; if you copied an
older pattern, fix the mount and run `docker compose down -v` once to clear the
mis-initialised volume.

**Port already allocated**
Another project holds `4100`, `8081`, or `5435`. Change `API_PORT`, `WEB_PORT`,
or `DB_PORT` in `.env`, then `docker compose up -d`.

**Migration fails with `relation "Order" already exists`**
You pointed the stack at a database that was created by `prisma db push`
instead of migrations. Baseline it:
`docker compose run --rm api node node_modules/prisma/build/index.js migrate resolve --applied 20261005075656_init`
then repeat for the other already-present migrations.

**Storefront loads but API calls fail**
`VITE_API_BASE_URL` is baked into the JS at build time. Fix it in `.env`, then
`docker compose build web && docker compose up -d web`. Also add the storefront
origin to `CORS_ORIGINS`.
