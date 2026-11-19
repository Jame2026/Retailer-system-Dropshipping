#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

"$DIR/pg/bin/pg_ctl.exe" -D "$DIR/pgdata" -m fast -w stop
