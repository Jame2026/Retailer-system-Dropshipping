import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
const mocks = vi.hoisted(() => ({ state: {} as any, handleClose: vi.fn(), navigate: vi.fn() }));
vi.mock('../src/components/storefront/useCartDrawer.js', () => ({ useCartDrawer: () => mocks.state }));
import { CartDrawer } from '../src/components/storefront/CartDrawer';
beforeEach(() => {
  mocks.handleClose.mockReset(); mocks.navigate.mockReset();
  mocks.state = {
    isCartOpen: true, handleClose: mocks.handleClose, navigate: mocks.navigate,
    panelRef: { current: null }, cart: [], step: 'cart', totalItems: 0,
    remainingForFree: 0, progressPct: 0, isPricingCart: false,
    pricingError: null, refreshCartPricing: vi.fn(),
  };
});
describe('CartDrawer interactions', () => {
  it('renders the accessible cart dialog only while the cart is open', () => {
    const { rerender } = render(<CartDrawer />);
    expect(screen.getByRole('dialog', { name: 'Shopping Cart' })).toBeInTheDocument();
    mocks.state = { ...mocks.state, isCartOpen: false };
    rerender(<CartDrawer />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('closes when the backdrop is clicked', () => {
    const { container } = render(<CartDrawer />);
    const backdrop = container.querySelector('.animate-backdrop-in');
    expect(backdrop).not.toBeNull();
    fireEvent.click(backdrop!);
    expect(mocks.handleClose).toHaveBeenCalledTimes(1);
  });
  it('closes from the labelled close button', () => {
    render(<CartDrawer />);
    fireEvent.click(screen.getByRole('button', { name: 'Close cart drawer' }));
    expect(mocks.handleClose).toHaveBeenCalledTimes(1);
  });
});
