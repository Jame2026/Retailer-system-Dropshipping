# Architecture: Markdown canonical, SQLite derived

## Layers and responsibilities

```
┌─────────────────────────────────────────────┐
│            Rust API (Axum, :4100)           │
│  handlers → services → indexer → markdown   │
└───────────────┬─────────────────────────────┘
                │
     ┌──────────┴──────────┐
     ▼                     ▼
memory/<type>/<slug>.md   memory.db (SQLite + FTS5)
   SOURCE OF TRUTH          DERIVED, REBUILDABLE
```

- **Markdown tree** — the only durable data. Human-readable, diffable, backed up by git or any file sync.
- **SQLite** — metadata rows plus an FTS5 table for fast list/search. It is a cache: deleting it must never lose a memory.
- **API** — the only writer. It serializes file and index mutations and can rebuild the index from disk.

## Directory layout

```
memory/
  user/
    prefers-terse-diffs.md
  feedback/
    integration-tests-hit-real-db.md
  project/
    pricing-rule-defaults.md
  reference/
    oncall-dashboard-url.md
memory.db
memory.db-wal
memory.db-shm          # runtime artifacts, gitignored
```

- One fact/decision per file.
- Slug derived from `name`; collisions get `-<uuid8>` appended.
- `id` in frontmatter is stable even if the slug (and therefore path) changes.
- Types are a closed set: `user`, `feedback`, `project`, `reference`. Reject anything else.

## Frontmatter contract

| Field | Type | Required | Notes |
| :--- | :--- | :--- | :--- |
| `id` | UUID string | yes | Immutable, server-generated |
| `name` | string ≤ 120 | yes | Display name; also slugs the path |
| `description` | string ≤ 300 | yes | One-line hook used in search results |
| `type` | enum | yes | Memory category |
| `tags` | string[] | no | Lowercase, max 20 |
| `created_at` | RFC 3339 | yes | Server-set, never changes |
| `updated_at` | RFC 3339 | yes | Server-set on every write |
| `source` | string? | no | Origin (URL, repo path, conversation id) |

Parsing rules:

- Strip an optional UTF-8 BOM, then require the file to start with `---` on its own line.
- The closing delimiter is the first line that is exactly `---`; YAML is everything between.
- The body starts after the closing delimiter, with at most one leading blank line trimmed.
- Reject files with no frontmatter or invalid YAML; during a full reindex, log and skip them, counting them as `skipped`.

## SQLite schema

```sql
PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 5000;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS memory (
  id            TEXT PRIMARY KEY,
  path          TEXT NOT NULL UNIQUE,        -- relative to memory root, '/'-separated
  kind          TEXT NOT NULL,               -- frontmatter.type
  name          TEXT NOT NULL,
  description   TEXT NOT NULL,
  tags          TEXT NOT NULL DEFAULT '[]',  -- JSON array
  content_hash  TEXT NOT NULL,               -- SHA-256 of rendered record
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  deleted_at    TEXT                         -- reserved for soft delete
);

CREATE INDEX IF NOT EXISTS idx_memory_kind    ON memory(kind);
CREATE INDEX IF NOT EXISTS idx_memory_updated ON memory(updated_at DESC);

CREATE VIRTUAL TABLE IF NOT EXISTS memory_fts USING fts5(
  id UNINDEXED,
  name,
  description,
  body,
  tags,
  tokenize = 'porter unicode61'
);

CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```

Notes:

- `memory_fts` is a standalone FTS table (not external-content) so it can be rebuilt independently of ids and paths.
- `content_hash` compares the on-disk record with the indexed record to detect external edits.
- `meta` stores `last_full_reindex` and `schema_version`.
- If you later move to soft deletes, filter `deleted_at IS NULL` in every query and treat reindex as the tombstone authority.

## Write path (create / update / delete)

```
acquire write mutex
  ↓
validate input (kind, limits, tags, body size)
  ↓
resolve id/path; reject unsafe paths
  ↓
write temp file in target dir → fsync → rename over target
  ↓
BEGIN; UPSERT memory; DELETE FROM memory_fts WHERE id=?; INSERT INTO memory_fts; COMMIT
  ↓
release mutex → respond 201/200
```

Delete: `remove_file` first, then a transaction removing `memory` and `memory_fts` rows. If the file is already gone, still clean the index and return success (idempotent).

Rename on update: compute the new slug; if it differs, create the parent directory, `rename` the file, then upsert the index with the new `path`. Never touch `id` or `created_at`.

## Read path

- `GET /memories/{id}`: `SELECT path FROM memory WHERE id=? AND deleted_at IS NULL`; read + parse the file; return frontmatter + body. On a miss, optionally reindex that one path if a file with that ID exists, then retry once.
- `GET /memories`: list from `memory` ordered by `updated_at DESC` with `LIMIT/OFFSET`; optional `kind` equality filter.
- `GET /memories?q=`: FTS5 join:
  ```sql
  SELECT m.id, m.path, m.kind, m.name, m.description, m.tags,
         m.created_at, m.updated_at,
         snippet(memory_fts, 3, '[', ']', '…', 12) AS snippet
  FROM memory_fts
  JOIN memory m ON m.id = memory_fts.id
  WHERE memory_fts MATCH ? AND m.deleted_at IS NULL
  ORDER BY rank
  LIMIT ? OFFSET ?;
  ```
- Escape/sanitize search input before `MATCH`: split on whitespace, keep `[A-Za-z0-9_]` only, wrap each token in double quotes, join with ` AND `. Empty result → no matches (not an error). Never pass raw input.

## Full reindex algorithm

1. Walk the memory root with `follow_links(false)`, visiting only `*.md` files.
2. Parse each file; skip + log malformed ones.
3. Compute the content hash; compare with the DB row:
   - hash matches and path matches → skip write (fast path),
   - otherwise upsert metadata + replace the FTS row,
   - when the same `id` moved to a new path, update `path` and remove the old FTS row (same statement keyed by `id`).
4. Collect the set of seen IDs.
5. Delete index rows (and FTS rows) whose IDs were not seen.
6. Store `last_full_reindex` in `meta`; return `{indexed, unchanged, skipped, removed, duration_ms}`.

Reindex must be idempotent: running it twice with unchanged files returns the same counts.

## Concurrency and durability

- SQLite: WAL + `busy_timeout(5000)` + `max_connections(1)` in `SqlitePoolOptions`. WAL allows concurrent readers alongside the single writer.
- API: wrap every file+DB mutation in one `tokio::sync::Mutex<()>` (or a per-id lock map if throughput matters). Reads do not take the lock.
- Atomic writes: same-directory temp file, `write_all`, `sync_all`, `rename`. On Windows, `rename` over an existing file is atomic for the same volume via `MoveFileEx`-style replace; keep temp and target in the same directory.
- Startup: create the memory root if missing, canonicalize it once, open the DB, run schema DDL, then optionally reindex. A corrupt `memory.db` is recoverable: stop, delete the DB files, reindex.
- Backups: copy/commit the Markdown tree. The DB is disposable.

## Security

- **Auth**: `/admin/*` requires a bearer token. When this API lives inside this repo's server, reuse the JWT verification from `server/middleware/authAdmin.ts` semantics (`purpose === "access"`); standalone, use a static `MEMORY_ADMIN_TOKEN` from env and a constant-time compare.
- **Path traversal**: whitelist `kind`, slugify `name`, reject `.`/`..`/absolute/Windows-drive components, then assert the joined path `starts_with(canonical_root)`.
- **Symlinks**: do not follow links while scanning; refuse to write through them.
- **Input limits**: 256 KiB body, 300-char description, 120-char name, 20 tags, 64-char slug; enforce before writing.
- **FTS safety**: tokenize and quote as above; bind parameters.
- **Secrets**: reject content matching obvious credential patterns if memories may be published; at minimum document that memory files must not contain tokens/passwords.
- **Error leakage**: 4xx messages are specific; 5xx messages are generic in production, matching `server/middleware/errorHandler.ts`.

## Operations

- **Observe**: structured tracing fields `memory_id`, `kind`, `path`, `op`, `duration_ms`; log reindex summaries.
- **Health**: return `{status:"healthy", db:"ok", indexed:<count>, pending:<index-drift>, timestamp}`. Compute drift cheaply only on demand (`?deep=true`) to avoid a full scan per probe.
- **Retention**: no automatic expiry by default. If asked, add `expires_at` to frontmatter and filter reads; delete only via explicit API.
- **Scaling boundary**: past ~10k files or ~100 MiB of bodies, move to per-type subdirectories plus pagination keysets and consider embedding-based recall. The Markdown-source-of-truth contract stays.
