#!/usr/bin/env bash
# Start the local PostgreSQL cluster used by the Rust backend.
# The binaries in ./pg were moved out of the old server/node_modules install;
# the data directory is the pre-existing dev cluster (retailer_dropshipping).
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PGDATA="$DIR/pgdata"
LOG="$DIR/postgres.log"
PORT="${PGPORT:-5432}"

if "$DIR/pg/bin/pg_ctl.exe" -D "$PGDATA" status >/dev/null 2>&1; then
  echo "PostgreSQL already running (port $PORT)"
  exit 0
fi

"$DIR/pg/bin/pg_ctl.exe" -D "$PGDATA" -l "$LOG" -o "-p $PORT" -w start
echo "PostgreSQL listening on 127.0.0.1:$PORT"
