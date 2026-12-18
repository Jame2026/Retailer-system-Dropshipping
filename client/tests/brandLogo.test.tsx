import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const get = vi.fn();
const update = vi.fn();
vi.mock('../src/services/brandService.js', () => ({ brandService: { get: () => get(), update: (i: unknown) => update(i) } }));
const toast = vi.fn();
vi.mock('../src/context/NotificationContext.js', () => ({ useNotification: () => ({ showToast: toast }) }));

const { Logo } = await import('../src/components/common/Logo.js');
const { BrandLogoCard } = await import('../src/components/modules/settings/BrandLogoCard.js');

const withClient = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

describe('Hao Haang logo', () => {
  beforeEach(() => { get.mockReset(); update.mockReset(); toast.mockReset(); });

  it('shows the season admins chose', async () => {
    get.mockResolvedValue({ logoSeason: 'autumn' });
    const { container } = withClient(<Logo />);
    expect(screen.getByText('Hao Haang')).toBeInTheDocument();
    await vi.waitFor(() => expect(container.querySelector('[data-season]')).toHaveAttribute('data-season', 'autumn'));
  });

  it('still renders without the app providers (falls back to Automatic)', () => {
    const { container } = render(<Logo season="classic" showText={false} />);
    expect(screen.getByRole('img', { name: 'Hao Haang' })).toBeInTheDocument();
    expect(container.querySelector('svg circle')).toBeNull();
  });

  it('adds the small seasonal mark only for the four seasons', () => {
    const { container } = render(<Logo season="winter" />);
    expect(container.querySelector('svg circle')).not.toBeNull();
  });

  it('admin card saves the chosen style', async () => {
    get.mockResolvedValue({ logoSeason: 'auto' });
    update.mockImplementation(async (input: unknown) => input);
    withClient(<BrandLogoCard />);
    const save = await screen.findByRole('button', { name: 'Save logo style' });
    expect(save).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: /Spring/ }));
    expect(screen.getAllByText('Hao Haang')[0].closest('[data-season]')).toHaveAttribute('data-season', 'spring');
    await userEvent.click(save);
    expect(update).toHaveBeenCalledWith({ logoSeason: 'spring' });
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('success', 'Logo style saved', expect.any(String)));
  });
});
