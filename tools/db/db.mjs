#!/usr/bin/env node
// Starts/stops the embedded PostgreSQL cluster, or reuses an already-running
// server. Replaces the bash-only wrapper so `npm run db:start` works from
// PowerShell/cmd on Windows (where `bash` may resolve to WSL and choke on the
// CRLF line endings of a checked-out .sh file).
//
// Usage: node tools/db/db.mjs start|stop

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(here, 'pgdata');
const logFile = path.join(here, 'postgres.log');
const isWindows = process.platform === 'win32';
const pgCtl = path.join(here, 'pg', 'bin', isWindows ? 'pg_ctl.exe' : 'pg_ctl');
const port = Number(process.env.PGPORT) || 5432;
const host = '127.0.0.1';

/** True when something is already accepting TCP connections on host:port. */
function portInUse() {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    const done = (result) => {
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(1500);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.error) {
    console.error(`[db] could not run ${command}: ${result.error.message}`);
    return 1;
  }
  return result.status ?? 1;
}

async function start() {
  if (await portInUse()) {
    console.log(`[db] PostgreSQL already running on ${host}:${port} — reusing it`);
    return 0;
  }

  if (!fs.existsSync(pgCtl)) {
    console.error(`[db] pg_ctl not found at ${pgCtl}`);
    console.error('[db] Start your own PostgreSQL server, or restore tools/db/pg.');
    return 1;
  }

  console.log(`[db] starting embedded PostgreSQL on ${host}:${port}`);
  return run(pgCtl, ['-D', dataDir, '-l', logFile, '-o', `-p ${port}`, '-w', 'start']);
}

async function stop() {
  if (!(await portInUse())) {
    console.log(`[db] nothing listening on ${host}:${port}`);
    return 0;
  }

  if (!fs.existsSync(pgCtl)) {
    console.error(`[db] pg_ctl not found at ${pgCtl}`);
    return 1;
  }

  console.log(`[db] stopping PostgreSQL on ${host}:${port}`);
  return run(pgCtl, ['-D', dataDir, '-m', 'fast', '-w', 'stop']);
}

const action = process.argv[2];
if (action === 'start') {
  process.exit(await start());
} else if (action === 'stop') {
  process.exit(await stop());
} else {
  console.error('Usage: node tools/db/db.mjs start|stop');
  process.exit(1);
}
