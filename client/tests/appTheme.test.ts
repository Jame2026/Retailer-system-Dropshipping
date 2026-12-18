import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const html = readFileSync(fileURLToPath(new URL('../index.html', import.meta.url)), 'utf8');
const css = readFileSync(fileURLToPath(new URL('../src/assets/styles/storefront-theme.css', import.meta.url)), 'utf8');

test('the whole app, store and admin portal, uses the Hao Haang palette from first paint', () => {
  assert.match(html, /<html[^>]*class="[^"]*\btheme-store\b/);
});

test('the palette keeps dark text on gold buttons', () => {
  const block = css.slice(css.indexOf('.theme-store {'));
  assert.match(block, /--color-primary: 242 179 61;/);
  assert.match(block, /--color-on-primary: 28 25 23;/);
});
