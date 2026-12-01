import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.resolve(__dirname, '..');
const mode = process.argv[2] || 'all';
const port = process.argv[3] || (mode === 'admin' ? '3001' : '3000');

const viteBin = path.join(clientDir, 'node_modules', 'vite', 'bin', 'vite.js');
const child = spawn(process.execPath, [viteBin, '--port', port], {
  cwd: clientDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    VITE_APP_MODE: mode,
    VITE_PORT: port,
  },
});

child.on('exit', (code) => process.exit(code ?? 0));
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => child.kill(sig));
}
