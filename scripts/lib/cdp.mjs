/**
 * Shared headless-Chrome plumbing for the verification scripts in this folder.
 *
 * Every script here drives a real Chrome over the DevTools Protocol, and each one
 * used to carry its own copy of the same ~60 lines: find the binary, spawn it with
 * the right flags, poll /json/list until devtools answers, wire a WebSocket with
 * request/response correlation, then enable the Page and Runtime domains. That
 * duplication is what this module replaces.
 */
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

export { sleep };

const CHROME_CANDIDATES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];

/** The Chrome binary to drive, or undefined if none is installed where we look. */
export function findChrome() {
  return process.env.CHROME_PATH || CHROME_CANDIDATES.find((p) => fs.existsSync(p));
}

async function waitForTarget(port) {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {
      // chrome is not listening yet
    }
    await sleep(500);
  }
  throw new Error('chrome devtools never came up');
}

/**
 * Launch headless Chrome on a random debugging port, attach to its first page and
 * enable the Page and Runtime domains.
 *
 * Exits the process with code 2 when Chrome cannot be found: every caller is a
 * command-line check that can do nothing useful without a browser.
 *
 * @param {object}   [options]
 * @param {string}   [options.label]     short name for the throwaway profile directory
 * @param {Function} [options.onEvent]   (method, params) for every CDP event, so a
 *                                       caller can watch console errors or exceptions
 * @param {{width: number, height: number}} [options.viewport]
 * @returns {Promise<{send: Function, evaluate: Function, close: Function,
 *                    socket: WebSocket, chrome: import('node:child_process').ChildProcess,
 *                    port: number}>}
 */
export async function openBrowser({ label = 'cdp', onEvent, viewport } = {}) {
  const chromePath = findChrome();
  if (!chromePath) {
    console.error('no chrome found — set CHROME_PATH');
    process.exit(2);
  }

  const port = 9700 + Math.floor(Math.random() * 150);
  const profileDir = path.join(os.tmpdir(), `retailer-${label}-${port}`);
  const chrome = spawn(
    chromePath,
    [
      '--headless', '--disable-gpu', '--no-sandbox', '--no-first-run', '--disable-extensions',
      `--user-data-dir=${profileDir}`, `--remote-debugging-port=${port}`, 'about:blank',
    ],
    { stdio: 'ignore' }
  );

  const socket = new WebSocket(await waitForTarget(port));
  let id = 0;
  const pending = new Map();

  socket.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
      return;
    }
    if (msg.method && onEvent) onEvent(msg.method, msg.params || {});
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

  /** Evaluate an expression in the page and return its value. */
  const evaluate = async (expression) => {
    const { result } = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    return result?.value;
  };

  if (viewport) {
    await send('Emulation.setDeviceMetricsOverride', {
      width: viewport.width,
      height: viewport.height,
      deviceScaleFactor: 1,
      mobile: false,
    });
  }

  const close = () => {
    try { chrome.kill(); } catch { /* already gone */ }
    try { socket.close(); } catch { /* already closed */ }
  };

  return { send, evaluate, close, socket, chrome, port };
}
