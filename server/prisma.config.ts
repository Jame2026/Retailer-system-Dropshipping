import dotenv from 'dotenv';
import path from 'node:path';
import { defineConfig } from 'prisma/config';

// The schema lives in prisma/schema/ as several files (the project caps any one
// file at 250 lines); Prisma merges every .prisma file in that folder.
// The Prisma CLI runs outside the app, so `config/env.ts` never executes.
// Load the same .env and derive DATABASE_URL from the flat DB_* variables.
dotenv.config({ path: path.resolve(__dirname, '.env') });

function urlFromDbEnv(): string {
  const user = encodeURIComponent(process.env.DB_USER || 'postgres');
  const pass = process.env.DB_PASSWORD ? `:${encodeURIComponent(process.env.DB_PASSWORD)}` : '';
  const host = process.env.DB_HOST || 'localhost';
  const port = process.env.DB_PORT || '5432';
  const name = process.env.DB_NAME || 'retailer_dropshipping';
  const ssl =
    process.env.DB_SSLMODE && process.env.DB_SSLMODE !== 'disable'
      ? `&sslmode=${process.env.DB_SSLMODE}`
      : '';
  return `postgresql://${user}${pass}@${host}:${port}/${name}?schema=public${ssl}`;
}

const url = (process.env.DATABASE_URL || '').trim() || urlFromDbEnv();
process.env.DATABASE_URL = url;

// schema.prisma declares `directUrl = env("DIRECT_URL")`; it must resolve even
// when the flat DB_* variables are the only thing set.
process.env.DIRECT_URL = (process.env.DIRECT_URL || '').trim() || url;

export default defineConfig({
  schema: 'prisma/schema',
  // Named explicitly: with a schema *folder*, Prisma otherwise looks for
  // migrations beside the folder and reports "no migration found".
  migrations: { path: 'prisma/migrations' },
  datasource: { url },
});
