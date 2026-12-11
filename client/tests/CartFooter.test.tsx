import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CartFooter } from '../src/components/storefront/CartFooter';
describe('CartFooter checkout guard', () => {
  it('keeps checkout disabled until the cart has a verified server price', () => {
    render(<CartFooter subtotal={25} shippingFee={5} isCheckingOut={false} step="cart" actionDisabled onAction={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    expect(screen.getByText('Estimated total')).toBeInTheDocument();
  });
  it('enables checkout after price verification and invokes the action', () => {
    const onAction = vi.fn();
    render(<CartFooter subtotal={25} shippingFee={5} isCheckingOut={false} step="cart" actionDisabled={false} isPriceVerified onAction={onAction} />);
    const checkout = screen.getByRole('button', { name: 'Checkout' });
    expect(checkout).toBeEnabled();
    expect(screen.getByText('Total')).toBeInTheDocument();
    fireEvent.click(checkout);
    expect(onAction).toHaveBeenCalledTimes(1);
  });
  it('does not allow another checkout action while order submission is in progress', () => {
    render(<CartFooter subtotal={25} shippingFee={5} isCheckingOut step="cart" actionDisabled={false} onAction={vi.fn()} />);
    expect(screen.getByRole('button', { name: /Creating order/ })).toBeDisabled();
  });
});
