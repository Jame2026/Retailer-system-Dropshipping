import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import EmbeddedPostgres from 'embedded-postgres';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const databaseDir = path.join(__dirname, '..', '.pgdata');
const DB_NAME = process.env.DB_NAME || 'retailer_dropshipping';
const PG_PORT = Number(process.env.PG_PORT || 5432);

const pg = new EmbeddedPostgres({
  databaseDir,
  user: 'postgres',
  password: 'postgres',
  port: PG_PORT,
  persistent: true,
});

async function main() {
  const alreadyInitialised = fs.existsSync(path.join(databaseDir, 'PG_VERSION'));

  if (!alreadyInitialised) {
    console.log(`Initialising new Postgres cluster at ${databaseDir} ...`);
    await pg.initialise();
  }

  console.log('Starting embedded PostgreSQL ...');
  await pg.start();

  const client = pg.getPgClient();
  await client.connect();
  const { rows } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [DB_NAME]);
  if (rows.length === 0) {
    console.log(`Creating database "${DB_NAME}" ...`);
    await pg.createDatabase(DB_NAME);
  } else {
    console.log(`Database "${DB_NAME}" already exists.`);
  }
  await client.end();

  console.log(`✅ PostgreSQL ready at postgresql://postgres:postgres@localhost:${PG_PORT}/${DB_NAME}`);
  console.log('   Press Ctrl+C to stop.');
}

const shutdown = async () => {
  try {
    await pg.stop();
  } catch {

  }
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

main().catch(async (err) => {
  console.error('Failed to start embedded PostgreSQL:', err.message);
  await shutdown();
  process.exit(1);
});
