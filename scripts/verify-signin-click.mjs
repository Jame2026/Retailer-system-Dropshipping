/**
 * Headless check that the storefront "Sign In / Register" control is clickable.
 *
 *   node scripts/verify-signin-click.mjs [origin]
 *
 * Loads the storefront, clicks the account control, and asserts the browser
 * actually lands on /login. Exits 1 when the click does nothing (the original
 * bug was a plain <div> with no handler).
 */
import { openBrowser, sleep } from './lib/cdp.mjs';

const origin = process.argv[2] || 'http://localhost:5173';

const { send, close } = await openBrowser({ label: 'signin-click' });

const evaluate = async (expression) => {
  const { result } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  return result?.value;
};

const failures = [];

// The desktop control is hidden below the `sm` breakpoint, so use a wide viewport.
await send('Emulation.setDeviceMetricsOverride', {
  width: 1280, height: 900, deviceScaleFactor: 1, mobile: false,
});

await send('Page.navigate', { url: `${origin}/` });
await sleep(2500);

const initialPath = await evaluate('location.pathname');
console.log(`landed: ${initialPath}`);

// Confirm the control is wired to /login before clicking (Link -> an <a href>).
const href = await evaluate(
  `(() => {
     const el = [...document.querySelectorAll('a')].find((a) => a.textContent.includes('Sign In / Register'));
     return el ? el.getAttribute('href') : null;
   })()`
);
console.log(`anchor href: ${href}`);
if (href !== '/login') {
  failures.push(`account control is not a link to /login (got ${JSON.stringify(href)})`);
}

await evaluate(
  `(() => {
     const el = [...document.querySelectorAll('a')].find((a) => a.textContent.includes('Sign In / Register'));
     if (el) el.click();
     return !!el;
   })()`
);

let landed = initialPath;
for (let i = 0; i < 20; i++) {
  await sleep(500);
  landed = await evaluate('location.pathname');
  if (landed !== initialPath) break;
}

console.log(`after click: ${landed}`);
if (landed !== '/login') {
  failures.push(`click did not navigate to /login (ended on ${landed})`);
}

const pageText = await evaluate('(document.body.innerText || "").replace(/\\n+/g, " | ").slice(0, 200)');
console.log(`page: ${pageText}`);

close();

if (failures.length) {
  console.log('\nFAILURES:');
  for (const f of failures) console.log(' - ' + f);
  process.exit(1);
}
console.log('\nSign-in control is clickable ✅');
process.exit(0);
