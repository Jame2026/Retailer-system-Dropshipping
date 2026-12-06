#!/bin/sh
set -e

echo "Applying Prisma migrations to ${DB_USER:-postgres}@${DB_HOST:-db}:${DB_PORT:-5432}/${DB_NAME:-retailer_dropshipping} ..."
node node_modules/prisma/build/index.js migrate deploy --schema prisma/schema.prisma

if [ "${RUN_SEED:-false}" = "true" ]; then
  echo "RUN_SEED=true -> seeding database ..."
  node dist/prisma/seed.js
fi

exec "$@"
