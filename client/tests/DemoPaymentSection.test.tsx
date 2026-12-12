import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { DemoPaymentSection } from '../src/components/storefront/DemoPaymentSection';

describe('DemoPaymentSection', () => {
  it('validates empty card fields before invoking submission', async () => {
    const onSubmitOutcome = vi.fn(async () => {});
    const onError = vi.fn();
    render(
      <>
        <DemoPaymentSection formId="test-pay-form" onSubmitOutcome={onSubmitOutcome} onError={onError} />
        <button type="submit" form="test-pay-form">Pay $19.98</button>
      </>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pay $19.98' }));
    expect(await screen.findByText('Enter the cardholder name.')).toBeInTheDocument();
    expect(screen.getByText('Enter a 13–19 digit card number.')).toBeInTheDocument();
    expect(onError).toHaveBeenCalledWith('Please correct the highlighted card details.');
    expect(onSubmitOutcome).not.toHaveBeenCalled();
  });

  it('submits success for test approval card and failed for test decline card', async () => {
    const onSubmitOutcome = vi.fn(async () => {});
    const onError = vi.fn();
    render(
      <>
        <DemoPaymentSection formId="test-pay-form" onSubmitOutcome={onSubmitOutcome} onError={onError} />
        <button type="submit" form="test-pay-form">Pay $19.98</button>
      </>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Approve (4242)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pay $19.98' }));
    await waitFor(() => expect(onSubmitOutcome).toHaveBeenCalledWith('success'));

    fireEvent.click(screen.getByRole('button', { name: 'Decline (0002)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pay $19.98' }));
    await waitFor(() => expect(onSubmitOutcome).toHaveBeenCalledWith('failed'));

    fireEvent.click(screen.getByRole('button', { name: 'Cancel attempt' }));
    await waitFor(() => expect(onSubmitOutcome).toHaveBeenCalledWith('cancelled'));
  });
});
