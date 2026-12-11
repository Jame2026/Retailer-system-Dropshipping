import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
afterEach(cleanup);
import '@testing-library/jest-dom/vitest';
Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
  configurable: true,
  get() { return this.closest('[role="dialog"]') ? document.body : null; },
});
Object.defineProperty(HTMLElement.prototype, 'inert', {
  configurable: true,
  get() { return this.hasAttribute('inert'); },
  set(value: boolean) { if (value) this.setAttribute('inert', ''); else this.removeAttribute('inert'); },
});
