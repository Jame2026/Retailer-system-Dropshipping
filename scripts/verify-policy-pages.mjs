/**
 * DS-31 check: load every store policy page in a real headless Chrome and verify it
 * renders, has the right heading, logs no console errors, and is linked from the footer.
 *
 * Stripe reviews these pages during account activation (DS-01), so this doubles as a
 * pre-launch gate: pass --strict to fail while any policy detail is still a placeholder.
 *
 *   node scripts/verify-policy-pages.mjs [origin] [--strict]
 *
 * Needs the storefront served at `origin` (default http://localhost:5173), e.g.
 * `npm run dev:store --prefix client` or `npm run preview --prefix client`.
 */
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const origin = (args.find((a) => !a.startsWith('--')) || 'http://localhost:5173').replace(/\/$/, '');

/** Each policy route and a distinctive string that only renders when it really loaded. */
const PAGES = [
  { route: '/policies/shipping', heading: 'Shipping Policy', mustContain: 'Delivery estimates' },
  { route: '/policies/refunds', heading: 'Returns & Refunds Policy', mustContain: 'Who pays return shipping' },
  { route: '/policies/terms', heading: 'Terms of Service', mustContain: 'Limitation of liability' },
  { route: '/policies/privacy', heading: 'Privacy Policy', mustContain: 'Cookies and browser storage' },
  { route: '/contact', heading: 'Contact Us', mustContain: 'What to include in your email' },
];

/** Shorthand URLs that must redirect rather than 404. */
const REDIRECTS = [
  { from: '/terms', to: '/policies/terms' },
  { from: '/privacy', to: '/policies/privacy' },
  { from: '/returns', to: '/policies/refunds' },
  { from: '/refunds', to: '/policies/refunds' },
  { from: '/shipping', to: '/policies/shipping' },
  { from: '/policies', to: '/policies/shipping' },
];

const CHROME =
  process.env.CHROME_PATH ||
  [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].find((p) => fs.existsSync(p));

if (!CHROME) {
  console.error('no chrome found — set CHROME_PATH');
  process.exit(2);
}

try {
  const res = await fetch(origin + '/', { redirect: 'manual' });
  if (!res.ok && res.status < 300) throw new Error(`HTTP ${res.status}`);
} catch (err) {
  console.error(`storefront not reachable at ${origin} — start it first (${err.message})`);
  process.exit(2);
}

const port = 9600 + Math.floor(Math.random() * 200);
const profileDir = path.join(os.tmpdir(), `retailer-policy-check-${port}`);
const chrome = spawn(
  CHROME,
  [
    '--headless',
    '--disable-gpu',
    '--no-sandbox',
    '--no-first-run',
    '--disable-extensions',
    `--user-data-dir=${profileDir}`,
    `--remote-debugging-port=${port}`,
    'about:blank',
  ],
  { stdio: 'ignore' }
);

const socket = new WebSocket(await waitForTarget(port));
let id = 0;
const pending = new Map();
let consoleErrors = [];

socket.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(msg.params?.exceptionDetails?.text || 'uncaught exception');
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
    consoleErrors.push((msg.params.args || []).map((a) => a.value ?? a.description ?? '?').join(' '));
  }
});

const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const callId = ++id;
    pending.set(callId, { resolve, reject });
    socket.send(JSON.stringify({ id: callId, method, params }));
  });

await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});

await send('Page.enable');
await send('Runtime.enable');

const evaluate = async (expression) => {
  const { result } = await send('Runtime.evaluate', { expression, returnByValue: true });
  return result?.value;
};

/** Navigate and wait until React has painted something substantial. */
async function goto(route) {
  await send('Page.navigate', { url: origin + route });
  for (let i = 0; i < 30; i++) {
    await sleep(400);
    if (await evaluate('!!document.querySelector("h1") && document.body.innerText.length > 200')) return true;
  }
  return false;
}

let failures = 0;
const placeholders = new Set();

console.log(`\nChecking policy pages at ${origin}${strict ? ' (strict)' : ''}\n`);

for (const page of PAGES) {
  consoleErrors = [];
  const painted = await goto(page.route);
  const info = await evaluate(`JSON.stringify({
    landed: location.pathname,
    h1: document.querySelector('h1')?.innerText || '',
    text: document.body.innerText,
  })`);
  const { landed, h1, text } = JSON.parse(info || '{}');

  const problems = [];
  if (!painted) problems.push('page never rendered');
  if (landed !== page.route) problems.push(`landed on ${landed}`);
  if (h1.trim() !== page.heading) problems.push(`h1 was "${h1.trim()}", expected "${page.heading}"`);
  if (!text?.includes(page.mustContain)) problems.push(`missing section "${page.mustContain}"`);
  if (consoleErrors.length) problems.push(`console errors: ${consoleErrors.join(' | ')}`);

  for (const marker of text?.match(/\[[A-Z][^[\]]{5,80}\]/g) || []) placeholders.add(marker);

  if (problems.length) {
    failures++;
    console.log(`  FAIL ${page.route}`);
    for (const p of problems) console.log(`       - ${p}`);
  } else {
    console.log(`  ok   ${page.route}  "${h1.trim()}"`);
  }
}

console.log('');
for (const r of REDIRECTS) {
  await goto(r.from);
  const landed = await evaluate('location.pathname');
  if (landed === r.to) {
    console.log(`  ok   ${r.from} → ${r.to}`);
  } else {
    failures++;
    console.log(`  FAIL ${r.from} → ${landed} (expected ${r.to})`);
  }
}

// Every policy page must be reachable from the storefront footer, or customers never find it.
await goto('/');
const footerHrefs = await evaluate(
  `JSON.stringify([...document.querySelectorAll('footer a')].map((a) => a.getAttribute('href')))`
);
const hrefs = JSON.parse(footerHrefs || '[]');
console.log('');
for (const page of PAGES) {
  if (hrefs.includes(page.route)) {
    console.log(`  ok   footer links to ${page.route}`);
  } else {
    failures++;
    console.log(`  FAIL footer does not link to ${page.route}`);
  }
}

if (placeholders.size) {
  console.log(`\n${placeholders.size} policy detail(s) still unfilled — set them in client/src/config/storePolicy.ts:`);
  for (const p of placeholders) console.log(`  ${p}`);
  if (strict) {
    failures++;
    console.log('  (--strict: counted as a failure, since Stripe reviews these pages)');
  }
}

console.log(failures === 0 ? '\nAll policy page checks passed.\n' : `\n${failures} check(s) failed.\n`);

chrome.kill();
socket.close();
process.exit(failures === 0 ? 0 : 1);

async function waitForTarget(portNum) {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${portNum}/json/list`);
      const page = (await res.json()).find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {
      // chrome not up yet
    }
    await sleep(500);
  }
  throw new Error('chrome devtools never came up');
}
