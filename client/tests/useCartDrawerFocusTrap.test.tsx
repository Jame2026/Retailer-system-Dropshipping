import React, { useCallback, useRef, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useCartDrawerFocusTrap } from '../src/components/storefront/useCartDrawerFocusTrap';
afterEach(() => { cleanup(); document.body.style.overflow = ''; });
function Harness() {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useCartDrawerFocusTrap(open, close, panelRef);
  return <div><main><button onClick={() => setOpen(true)}>Open cart</button>
    <div data-testid="background-content">Storefront content</div>
  </main>{open && <div><div ref={panelRef} role="dialog" aria-modal="true" aria-label="Shopping Cart">
    <button>First action</button><button>Last action</button>
  </div></div>}</div>;
}
function makeFocusable(el: HTMLElement) {
  Object.defineProperty(el, 'offsetParent', { configurable: true, value: document.body });
}
describe('useCartDrawerFocusTrap', () => {
  it('moves focus into the dialog, locks scrolling, and makes background inert', async () => {
    render(<Harness />); fireEvent.click(screen.getByRole('button', { name: 'Open cart' }));
    const first = await screen.findByRole('button', { name: 'First action' });
    const last = screen.getByRole('button', { name: 'Last action' });
    makeFocusable(first); makeFocusable(last);
    await waitFor(() => expect(document.activeElement).toBe(first));
    expect(document.body.style.overflow).toBe('hidden');
    expect(screen.getByTestId('background-content').parentElement).toHaveProperty('inert', true);
  });
  it('wraps Tab from the last control to the first', async () => {
    render(<Harness />); fireEvent.click(screen.getByRole('button', { name: 'Open cart' }));
    const first = await screen.findByRole('button', { name: 'First action' });
    const last = screen.getByRole('button', { name: 'Last action' });
    makeFocusable(first); makeFocusable(last); last.focus();
    fireEvent.keyDown(window, { key: 'Tab' }); expect(document.activeElement).toBe(first);
  });
  it('wraps Shift+Tab from the first control to the last', async () => {
    render(<Harness />); fireEvent.click(screen.getByRole('button', { name: 'Open cart' }));
    const first = await screen.findByRole('button', { name: 'First action' });
    const last = screen.getByRole('button', { name: 'Last action' });
    makeFocusable(first); makeFocusable(last); first.focus();
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true }); expect(document.activeElement).toBe(last);
  });
  it('closes on Escape and restores scroll, inert state, and opener focus', async () => {
    render(<Harness />); const opener = screen.getByRole('button', { name: 'Open cart' });
    opener.focus(); fireEvent.click(opener); const first = await screen.findByRole('button', { name: 'First action' });
    makeFocusable(first); screen.getByRole('button', { name: 'Last action' });
    const background = screen.getByTestId('background-content');
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(document.body.style.overflow).toBe('');
    expect(background.parentElement).toHaveProperty('inert', false);
    expect(document.activeElement).toBe(opener);
  });
});
