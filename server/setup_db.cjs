/**
 * Dev helper: wipe the embedded Postgres data directory and re-run initdb.
 *
 * Nothing here goes through a shell. Paths are passed to the program as argument
 * vectors, so a directory name containing a space or a shell metacharacter cannot
 * turn into another command — and the removal uses fs.rmSync rather than `rm -rf`,
 * which also makes this work on Windows, where `rm` and `pkill` do not exist.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const dbDir = path.join(__dirname, '.pgdata');

/** Stop any stray postgres still holding the data directory open. */
function killStalePostgres() {
  const [cmd, args] =
    process.platform === 'win32'
      ? ['taskkill', ['/F', '/IM', 'postgres.exe']]
      : ['pkill', ['-9', 'postgres']];
  try {
    execFileSync(cmd, args, { stdio: 'ignore' });
    console.log('Killed stale postgres processes');
  } catch {
    // Nothing running, or the tool is absent — either way there is nothing to stop.
    console.log('No stale postgres processes to kill');
  }
}

killStalePostgres();

if (fs.existsSync(dbDir)) {
  console.log('Removing .pgdata...');
  fs.rmSync(dbDir, { recursive: true, force: true });
  console.log('Removed .pgdata');
}
console.log('Exists after removal:', fs.existsSync(dbDir));

const initdb = path.join(
  __dirname, 'node_modules', '@embedded-postgres', 'windows-x64', 'native', 'bin', 'initdb.exe'
);

if (!fs.existsSync(initdb)) {
  console.log(`initdb not found at ${initdb} — is @embedded-postgres installed for this platform?`);
  process.exitCode = 1;
} else {
  console.log('Running initdb...');
  try {
    // Argument vector, no shell: the paths are data, never command text.
    const result = execFileSync(initdb, ['-D', dbDir], { encoding: 'utf8', cwd: __dirname });
    console.log('initdb result:', result);
  } catch (err) {
    console.log('initdb stdout:', err.stdout ? err.stdout.toString() : 'none');
    console.log('initdb stderr:', err.stderr ? err.stderr.toString() : 'none');
    console.log('initdb error:', err.message);
  }
}

if (fs.existsSync(path.join(dbDir, 'global', 'pg_control'))) {
  console.log('SUCCESS: pg_control found!');
} else {
  console.log('FAILURE: pg_control not found');
  if (fs.existsSync(dbDir)) console.log('Contents of .pgdata:', fs.readdirSync(dbDir).join(', '));
  process.exitCode = 1;
}
