---
name: memory-md-sqlite-rust
description: Design, implement, or extend a durable agent-memory system where Markdown files are the source of truth and SQLite is a rebuildable search index, served by a Rust (Axum) HTTP API. Use when adding persistent memory, when memory must be human-readable on disk, when adding full-text search over memories, or when migrating this repo's Node/Express API to Rust.
---

# Memory in Markdown + SQLite, served by a Rust API

Use this skill to build a memory subsystem with three layers:

1. **Markdown files** — canonical, human-readable, git-diffable memory records.
2. **SQLite** — a derived index (metadata + FTS5) that makes listing, filtering, and full-text search fast. Always rebuildable from the `.md` files.
3. **Rust API (Axum)** — CRUD + search + reindex endpoints with the same response envelope this repo already uses.

The `references/` files contain the full design and code. Read them in this order:
`references/architecture.md` → `references/rust-api.md` → `references/node-to-rust-migration.md`.

## When to use this skill

- The user asks for persistent/durable memory for an agent, assistant, or service.
- The user wants memories stored as readable files (Markdown/YAML) rather than only a database.
- The user wants SQLite search, tags, filtering, or full-text recall over memory files.
- The user wants a Rust API and/or a migration away from a Node/Express backend (this repo's `server/`).

Do **not** use it for ephemeral conversation state (use the existing plan/task mechanisms), or when the deliverable is only a database schema with no Markdown requirement.

## Non-negotiable design rules

1. **Markdown is the source of truth.** SQLite holds derived data only. `POST /api/memory/admin/reindex` must be able to reconstruct the whole index from the file tree.
2. **File first, index second.** Every mutation writes the file atomically, then updates SQLite. A crash between the two is repaired by reindex; the reverse order loses data.
3. **Stable IDs.** Each memory gets a UUID in its frontmatter and never changes. Human-readable path/slug is presentation, not identity.
4. **Atomic writes.** Write to a temp file in the same directory, then `rename` over the target. Never truncate in place.
5. **Parameterized SQL only.** Never interpolate user text into SQL, including FTS `MATCH` input — sanitize tokens and bind them.
6. **Single writer.** Open SQLite with WAL, `busy_timeout`, `max_connections(1)`, and serialize file+DB mutations behind one async mutex.
7. **Path safety.** Whitelist `kind`, slugify names, reject `..`/absolute paths, canonicalize the memory root, and do not follow symlinks when scanning.
8. **No secrets.** Memory files are often committed; reject or redact credentials.

## Memory file format

```markdown
---
id: 018f4c2e-6a1b-7c3d-9e0f-1a2b3c4d5e6f
name: Dropshipping pricing rule
description: Markup multiplier defaults and how overrides are resolved
type: project
tags: [pricing, orders]
created_at: 2026-11-18T00:00:00Z
updated_at: 2026-11-18T00:00:00Z
---

Free-form Markdown body. Keep it concise and self-contained; one fact or
decision per file so updates stay conflict-free.
```

- `type` ∈ `user | feedback | project | reference` (extend only if asked).
- Path is `memory/<type>/<slug>.md`; slug is lowercase `[a-z0-9-]`, max 64 chars.
- Body limit: 256 KiB. File count limit: 10k before pagination/sharding is required.

## Procedure

1. **Inspect the target project.** Find existing response envelopes, ports, env conventions, auth middleware, and any current memory implementation. In this repo: Express at `server/`, port `4000`, success `{ success: true, data }`, error `{ success: false, error, details? }`, JWT bearer auth in `server/middleware/authAdmin.ts`, Prisma/Postgres, pino, zod.
2. **Choose placement.** Default to a standalone service on port `4100`, mounted at `/api/memory`, so it cannot collide with existing routes. Only merge into an existing server when the user explicitly asks.
3. **Implement in module order.** `config` + `error` → `db` (schema/migrations) → `markdown` (parse/render/slug/atomic write) → `indexer` (upsert/reindex/search) → `routes`/handlers → `main`.
4. **Add the endpoints** below with the repo's envelope and status codes.
5. **Reindex on boot** (or behind a flag) so a deleted/corrupted `memory.db` self-heals.
6. **Verify** using the checklist at the end. Do not report success without running the checks you can run.

## API contract

All responses use the existing repo envelope. Mount under `/api/memory`.

| Method | Path | Purpose | Codes |
| :--- | :--- | :--- | :--- |
| GET | `/health` | Liveness + indexed count | 200 |
| GET | `/api/memory/memories?type=&q=&limit=&offset=` | List / full-text search | 200, 400 |
| GET | `/api/memory/memories/{id}` | Read one memory incl. body | 200, 404 |
| POST | `/api/memory/memories` | Create | 201, 400, 409 |
| PUT | `/api/memory/memories/{id}` | Update / rename | 200, 400, 404 |
| DELETE | `/api/memory/memories/{id}` | Delete file + index row | 200, 404 |
| POST | `/api/memory/admin/reindex` | Rebuild index from files | 200, 401 |

Defaults: `limit=50` (max 200), `offset=0`. Protect `/admin/*` with a bearer token; when integrating into `server/`, reuse the existing JWT middleware instead of a static token.

## Node → Rust: the short version

- Express `Router` → `axum::Router`; middleware → `tower` layers (`TraceLayer`, `CorsLayer`, `RequestBodyLimitLayer`).
- Controllers/services → `async fn` handlers + plain service modules. Errors → one `ApiError` implementing `IntoResponse`.
- `zod` → `serde` deserialization plus explicit field validation (or `validator`/`garde`).
- Prisma/Postgres → `sqlx` (or SeaORM); keep Prisma as the migration owner during a phased cutover.
- `dotenv` → `dotenvy`; `pino` → `tracing` + `tracing-subscriber`; `jsonwebtoken` → `jsonwebtoken` crate; `bcryptjs` → `argon2`/`bcrypt`; `express-rate-limit` → `tower_governor`; `axios` → `reqwest`; `ioredis` → `redis`; `node-cron` → `tokio-cron-scheduler`.
- HMAC webhooks → `hmac` + `sha2` with constant-time verification.
- `node:test` + `supertest` → `#[tokio::test]` + `tower::ServiceExt::oneshot` (and `reqwest` for end-to-end).

Migrate in phases: contract tests → pure logic → read endpoints → write endpoints/webhooks → workers → cutover. Keep the envelope, status codes, env var names, and port unchanged so the client does not need edits. Full mapping and a repo-specific plan are in `references/node-to-rust-migration.md`.

## Verification checklist

- [ ] `cargo fmt --check`
- [ ] `cargo clippy --all-targets -- -D warnings`
- [ ] `cargo test` (slugify, frontmatter round-trip, FTS sanitizer, handler tests)
- [ ] Server starts; `GET /health` returns counts.
- [ ] Create → file exists on disk with valid frontmatter → `GET` returns it → `GET ?q=` finds it.
- [ ] Update renames only the file path; ID and `created_at` are unchanged.
- [ ] Delete removes both file and index row; `GET` returns 404.
- [ ] Delete `memory.db`, restart, reindex → all records and search results return.
- [ ] `POST /admin/reindex` twice → identical counts (idempotent).
- [ ] `q="' OR 1=1 --"` returns 0 results, never a 500.
- [ ] `type=../../etc` and `id=../../x` are rejected with 400.
- [ ] Concurrent create/update of the same ID does not corrupt the file or double-insert FTS rows.

If Rust is not installed in the environment, say so explicitly and report which checks were skipped — do not claim compilation or tests passed.

## Pitfalls to avoid

- Treating SQLite as the source of truth → files and DB drift. Reindex must always win.
- Updating the index before the file → crash loses the memory.
- `DELETE FROM memory_fts` without also removing the main row → stale search hits.
- FTS5 `MATCH` with raw user input → syntax errors or query injection. Tokenize, quote, and bind.
- Deriving the file path straight from the request → path traversal. Slugify + canonical-root check.
- One giant memory file → merge conflicts and poor recall. One fact per file.
- Forgetting `PRAGMA journal_mode=WAL` and `busy_timeout` under load.
- Reindex throwing on one malformed file and aborting all others → log and skip bad files.
- Putting secrets or raw tokens in memory files.
