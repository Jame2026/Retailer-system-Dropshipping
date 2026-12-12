import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ state: {} as any, handleClose: vi.fn(), navigate: vi.fn(), setStep: vi.fn() }));
vi.mock('../src/components/storefront/useCartDrawer.js', () => ({ useCartDrawer: () => mocks.state }));
vi.mock('../src/components/storefront/StripePaymentSection.js', () => ({
  StripePaymentSection: () => <div data-testid="stripe-payment-section">Stripe Payment Element</div>,
}));
vi.mock('../src/components/storefront/PaymentMethodSelector.js', () => ({
  PaymentMethodSelector: () => <div data-testid="payment-method-selector">Payment Methods</div>,
}));

import { CartDrawer } from '../src/components/storefront/CartDrawer';

beforeEach(() => {
  mocks.handleClose.mockReset();
  mocks.navigate.mockReset();
  mocks.setStep.mockReset();
  mocks.state = {
    isCartOpen: true, handleClose: mocks.handleClose, navigate: mocks.navigate,
    panelRef: { current: null }, cart: [], step: 'cart', setStep: mocks.setStep, totalItems: 0,
    subtotal: 0, shippingFee: 0, remainingForFree: 0, progressPct: 0,
    isPricingCart: false, pricingError: null, refreshCartPricing: vi.fn(),
    paymentMode: 'stripe', paymentMethod: 'card', setPaymentMethod: vi.fn(),
    paymentStage: 'idle',
    shipping: { name: 'Alex Morgan', email: 'alex@example.com', phone: '', address1: '742 Evergreen', city: 'Austin', province: 'TX', zip: '78701', countryCode: 'US' },
    setFormError: vi.fn(), handlePaymentError: vi.fn(), handlePaymentConfirmed: vi.fn(),
    handleDemoPaymentSubmit: vi.fn(), isCheckingOut: false, isPreparingPayment: false,
    clientSecret: null, setIsPaying: vi.fn(),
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

  it('renders checkout stepper, shipping summary, Stripe/Demo inputs, and live payment progress', () => {
    mocks.state = {
      ...mocks.state,
      cart: [{ id: 'p1', sku: 'SKU-1', title: 'Item', price: 20, quantity: 1, image: '' }],
      totalItems: 1, subtotal: 20, shippingFee: 4.99, step: 'payment',
      serverCart: { subtotal: 20, shipping: 4.99, total: 24.99, freeShippingThreshold: 75, lines: [] },
      clientSecret: 'pi_test_secret', paymentMode: 'stripe',
    };
    const { rerender } = render(<CartDrawer />);
    expect(screen.getByRole('navigation', { name: 'Checkout progress' })).toBeInTheDocument();
    expect(screen.getByText(/Austin, TX 78701/)).toBeInTheDocument();
    expect(screen.getByTestId('payment-method-selector')).toBeInTheDocument();
    expect(screen.getByTestId('stripe-payment-section')).toBeInTheDocument();

    mocks.state = {
      ...mocks.state,
      paymentMode: 'demo',
      clientSecret: null,
      paymentStage: 'authorizing',
      isCheckingOut: true,
    };
    rerender(<CartDrawer />);
    expect(screen.getByRole('status')).toHaveTextContent('Authorizing payment');
    expect(screen.getByRole('progressbar', { name: 'Payment processing progress' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Card number/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Processing payment/ })).toBeDisabled();
  });
});
