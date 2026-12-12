import React, { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CheckoutForm } from '../src/components/storefront/CheckoutForm';
import type { CustomerShippingInfo } from '../src/utils/shippingInfo';

describe('CheckoutForm sample fill and CountryCombobox', () => {
  it('keeps Fill Sample address instead of reverting to prior shipping state on outside mousedown', () => {
    const submitted: CustomerShippingInfo[] = [];
    function Harness() {
      const [shipping, setShipping] = useState<CustomerShippingInfo>({
        name: 'Old Name', email: 'old@example.com', phone: '', address1: '1 Old St',
        address2: '', city: 'Old City', province: 'BTB', zip: '12345', countryCode: 'US',
      });
      return (
        <div>
          <CheckoutForm
            shipping={shipping}
            cart={[{ id: 'p1', sku: 'SKU-1', title: 'Item', price: 20, quantity: 1, image: '' }]}
            onChange={setShipping}
            onSubmit={() => submitted.push(shipping)}
          />
          <button
            type="button"
            onMouseDown={() => {}}
            onClick={() => submitted.push(shipping)}
          >
            Continue to Payment
          </button>
        </div>
      );
    }

    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /Fill Sample/i }));
    const nextBtn = screen.getByRole('button', { name: 'Continue to Payment' });
    fireEvent.mouseDown(nextBtn);
    fireEvent.click(nextBtn);

    expect(submitted[0].province).toBe('TX');
    expect(submitted[0].city).toBe('Austin');
    expect(submitted[0].zip).toBe('78701');
  });
});
