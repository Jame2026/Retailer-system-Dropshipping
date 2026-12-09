import { openBrowser, sleep } from './lib/cdp.mjs';

const origin = process.argv[2] || 'http://localhost:5173';
const stamp = Date.now().toString(36);
const account = {
  email: `flow.${stamp}@example.com`,
  password: `Pass${stamp}9`,
  name: `Flow Tester ${stamp}`,
};

const { send, close } = await openBrowser({ label: 'auth-flows' });

const evaluate = async (expression, awaitPromise = false) => {
  const { result } = await send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
  return result?.value;
};

const state = async () =>
  JSON.parse(
    (await evaluate(`JSON.stringify({
      path: location.pathname,
      hasToken: !!localStorage.getItem('retailer_auth_token'),
      hasUser: !!localStorage.getItem('retailer_auth_user'),
      text: (document.body.innerText || '').replace(/\\n+/g, ' | ').slice(0, 260)
    })`)) || '{}'
  );

const failures = [];

await send('Page.navigate', { url: `${origin}/admin/login` });
await sleep(1500);
await evaluate(`localStorage.clear()`);
await send('Page.navigate', { url: `${origin}/admin/login` });
await sleep(1500);

await evaluate(`(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Create Database User'));
  if (btn) btn.click();
  return !!btn;
})()`);
await sleep(500);

await evaluate(`(() => {
  const set = (el, v) => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const byPlaceholder = (p) => [...document.querySelectorAll('input')].find((i) => i.placeholder === p);
  set(byPlaceholder('e.g. Alex Morgan'), ${JSON.stringify(account.name)});
  set(byPlaceholder('admin@retailer-system.com'), ${JSON.stringify(account.email)});
  set(byPlaceholder('••••••••'), ${JSON.stringify(account.password)});
  return true;
})()`);
await sleep(400);

await evaluate(`(() => {
  const btn = [...document.querySelectorAll('button[type="submit"]')].find((b) => b.textContent.includes('Create Admin'));
  if (btn) btn.click();
  return !!btn;
})()`);

for (let i = 0; i < 20; i++) {
  await sleep(500);
  const s = await state();
  if (s.path !== '/admin/login' && s.text.length > 80) break;
}
const afterRegister = await state();
console.log('=== REGISTER ===');
console.log(`account: ${account.email}`);
console.log(`landed: ${afterRegister.path}  token=${afterRegister.hasToken} user=${afterRegister.hasUser}`);
console.log(`page: ${afterRegister.text}`);
if (afterRegister.path === '/admin/login' || !afterRegister.hasToken) {
  failures.push('register did not sign the user in directly');
}

await evaluate(`localStorage.clear()`);
await send('Page.navigate', { url: `${origin}/admin/login` });
await sleep(1500);

await evaluate(`(() => {
  const set = (el, v) => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const inputs = [...document.querySelectorAll('input')];
  const emailEl = inputs.find((i) => i.type === 'email');
  const passEl = inputs.find((i) => i.type === 'password');
  set(emailEl, ${JSON.stringify(account.email)});
  set(passEl, ${JSON.stringify(account.password)});
  return true;
})()`);
await sleep(400);
await evaluate(`(() => {
  const btn = [...document.querySelectorAll('button[type="submit"]')].find((b) => b.textContent.includes('Sign In'));
  if (btn) btn.click();
  return !!btn;
})()`);
await sleep(4000);

const firstTry = await state();
if (firstTry.path === '/admin/login' && /too many requests/i.test(firstTry.text)) {
  console.log('rate-limited — waiting 35s and retrying once…');
  await sleep(35_000);
  await evaluate(`(() => {
    const btn = [...document.querySelectorAll('button[type="submit"]')].find((b) => b.textContent.includes('Sign In'));
    if (btn) btn.click();
    return !!btn;
  })()`);
  await sleep(4000);
}

const afterLogin = await state();
const prefilledEmail = await evaluate(`(document.querySelector('input[type=email]') || {}).value || ''`);
console.log('\n=== LOGIN ===');
console.log(`landed: ${afterLogin.path}  token=${afterLogin.hasToken} user=${afterLogin.hasUser}`);
console.log(`email field: ${prefilledEmail}`);
console.log(`page: ${afterLogin.text}`);

const handedOff = afterLogin.path === '/login' && prefilledEmail === account.email;
if (afterLogin.path === '/admin/login' && !afterLogin.hasToken) {
  failures.push('login was a dead end (stayed on /admin/login with no session)');
} else if (!afterLogin.hasToken && !handedOff) {
  failures.push(`login ended on ${afterLogin.path} without a session or OTP hand-off`);
}

close();

if (failures.length) {
  console.log('\nFAILURES:');
  for (const f of failures) console.log(' - ' + f);
  process.exit(1);
}
console.log('\nflows OK');
process.exit(0);
