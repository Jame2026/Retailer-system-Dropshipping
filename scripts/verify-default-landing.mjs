/**
 * Headless check of what the app's DEFAULT landing page actually is.
 *
 *   node scripts/verify-default-landing.mjs [origin]
 *
 * Loads the origin root in real headless Chrome, waits for the SPA to render,
 * then reports the final URL and whether the storefront or a login page showed.
 */
import { openBrowser, sleep } from './lib/cdp.mjs';

const origin = process.argv[2] || 'http://localhost:5173';

const { send, evaluate, close } = await openBrowser({
  label: 'default-landing',
  viewport: { width: 1280, height: 900 },
});

await send('Page.navigate', { url: `${origin}/` });
await sleep(3500);

const finalPath = await evaluate('location.pathname');
const finalUrl = await evaluate('location.href');
const title = await evaluate('document.title');
const bodyText = (await evaluate('(document.body.innerText || "")')) || '';
// Copy from the storefront shell (nav + hero), not from a product list, so this
// keeps working when the catalog is empty or the featured products change.
const hasStorefront = /Shop All|New Arrivals|Verified Direct Catalog|Elevated Everyday Goods/i.test(bodyText);
// Must be specific to the ADMIN login page: the public storefront has its own
// "Sign in" link in the header, which a looser pattern matches on every page.
const hasLogin = /Admin Sign In|Staff Portal|Create an admin account/i.test(bodyText);

console.log(`final url : ${finalUrl}`);
console.log(`final path: ${finalPath}`);
console.log(`title     : ${title}`);
console.log(`storefront marker: ${hasStorefront}`);
console.log(`login marker     : ${hasLogin}`);

close();

let page;
if (hasStorefront && !hasLogin) page = 'storefront (public)';
else if (hasLogin && !hasStorefront) page = 'login';
else if (hasStorefront && hasLogin) page = 'storefront (contains a Sign in control — expected)';
else page = 'unknown / blank';

console.log(`\nDEFAULT LANDING = ${page}`);
process.exit(0);
