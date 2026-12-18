import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const subscribe = vi.fn();
vi.mock('../src/services/newsletterService.js', () => ({ newsletterService: { subscribe: (...a: unknown[]) => subscribe(...a) } }));

const { NewsletterForm } = await import('../src/components/storefront/footer/NewsletterForm.js');

function renderForm() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><NewsletterForm /></MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('footer newsletter form', () => {
  // Braces matter: a function returned from beforeEach runs as cleanup after each test.
  beforeEach(() => { subscribe.mockReset(); });

  it('sends the trimmed email with an empty bot trap and thanks the visitor', async () => {
    subscribe.mockResolvedValue("Thanks! You're on the list.");
    renderForm();
    await userEvent.type(screen.getByLabelText('Email address'), '  jane@example.com ');
    await userEvent.click(screen.getByRole('button', { name: 'Subscribe' }));
    expect(subscribe).toHaveBeenCalledWith('jane@example.com', '');
    expect(await screen.findByRole('status')).toHaveTextContent("Thanks! You're on the list.");
  });

  it("shows the server's message and marks the field invalid", async () => {
    subscribe.mockImplementation(async () => {
      throw Object.assign(new Error('Validation failed'), { status: 400, details: [{ message: 'Please enter a valid email address.' }] });
    });
    renderForm();
    const input = screen.getByLabelText('Email address');
    await userEvent.type(input, 'nope');
    await userEvent.click(screen.getByRole('button', { name: 'Subscribe' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Please enter a valid email address.');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    await userEvent.type(input, 'x');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('explains a rate limit in plain words', async () => {
    subscribe.mockImplementation(async () => { throw Object.assign(new Error('Too many requests'), { status: 429 }); });
    renderForm();
    await userEvent.type(screen.getByLabelText('Email address'), 'a@b.co');
    await userEvent.click(screen.getByRole('button', { name: 'Subscribe' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Please try again in an hour.');
  });

  it('keeps the bot trap out of reach of people and screen readers', () => {
    const { container } = renderForm();
    const trap = container.querySelector('input[name="website"]')!;
    expect(trap).toHaveAttribute('tabindex', '-1');
    expect(trap.closest('[aria-hidden="true"]')).not.toBeNull();
  });
});
