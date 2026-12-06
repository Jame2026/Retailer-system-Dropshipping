import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import EmbeddedPostgres from 'embedded-postgres';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const databaseDir = path.join(__dirname, '..', '.pgdata');
const DB_NAME = process.env.DB_NAME || 'retailer_dropshipping';
const DB_USER = process.env.DB_USER || 'postgres';
const DB_PASSWORD = process.env.DB_PASSWORD || 'postgres';
const PG_PORT = Number(process.env.DB_PORT || 5432);

const pg = new EmbeddedPostgres({
  databaseDir,
  user: DB_USER,
  password: DB_PASSWORD,
  port: PG_PORT,
  persistent: true,
});

// A previous `npm run dev` may still own the cluster. Starting a second
// postmaster on the same data directory aborts with `lock file
// "postmaster.pid" already exists`, which takes the whole concurrently run down.
function readLockPid() {
  try {
    const raw = fs.readFileSync(path.join(databaseDir, 'postmaster.pid'), 'utf8');
    const pid = Number(raw.split('\n')[0].trim());
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

let ownsCluster = false;

async function main() {
  const alreadyInitialised = fs.existsSync(path.join(databaseDir, 'PG_VERSION'));

  const lockPid = readLockPid();
  if (lockPid && isProcessAlive(lockPid)) {
    console.log(`✅ PostgreSQL already running (PID ${lockPid}) on port ${PG_PORT}. Reusing it.`);
    // `npm run dev` uses `concurrently -k`, which tears the whole stack down when
    // any child exits. Stay alive so a second `npm run dev` reuses this cluster
    // instead of taking the stack with it; the owner process still stops it.
    setInterval(() => {}, 1 << 30);
    return;
  }

  // A crashed postmaster can leave the pid file behind; it blocks startup.
  if (lockPid) {
    console.log(`Removing stale .pgdata/postmaster.pid (PID ${lockPid} is gone) ...`);
    fs.rmSync(path.join(databaseDir, 'postmaster.pid'), { force: true });
  }

  if (!alreadyInitialised) {
    console.log(`Initialising new Postgres cluster at ${databaseDir} ...`);
    await pg.initialise();
  }

  console.log('Starting embedded PostgreSQL ...');
  ownsCluster = true;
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

  console.log(`✅ PostgreSQL ready at postgresql://${DB_USER}:***@localhost:${PG_PORT}/${DB_NAME}`);
  console.log('   Press Ctrl+C to stop.');
}

const shutdown = async (code = 0) => {
  if (ownsCluster) {
    try {
      await pg.stop();
    } catch {

    }
  }
  process.exit(code);
};
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

main().catch(async (err) => {
  const reason =
    err instanceof Error
      ? err.message
      : `postgres exited before accepting connections (is port ${PG_PORT} already in use?)`;
  console.error(`Failed to start embedded PostgreSQL: ${reason}`);
  await shutdown(1);
});
