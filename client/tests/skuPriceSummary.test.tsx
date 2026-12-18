import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SkuPriceSummary } from '../src/components/modules/catalog/SkuPriceSummary.js';

describe('SkuPriceSummary', () => {
  it('adds the cost lines and shows profit and margin', () => {
    render(<SkuPriceSummary productCost={0.04} shippingCost={3.5} sellingPrice={11.99} formulaPrice={11.99} onResetPrice={() => {}} />);
    expect(screen.getByText('$3.54')).toBeTruthy();
    expect(screen.getByText('Profit per order')).toBeTruthy();
    expect(screen.getByText('+$8.45')).toBeTruthy();
    expect(screen.getByText('70% margin')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('flags a price below cost as a loss', () => {
    render(<SkuPriceSummary productCost={10} shippingCost={5} sellingPrice={12} formulaPrice={40.99} onResetPrice={() => {}} />);
    expect(screen.getByText('Loss per order')).toBeTruthy();
    expect(screen.getByText('−$3.00')).toBeTruthy();
  });

  it('offers the formula price when a custom price was typed', () => {
    const reset = vi.fn();
    render(<SkuPriceSummary productCost={1} shippingCost={1} sellingPrice={20} formulaPrice={7.99} onResetPrice={reset} />);
    fireEvent.click(screen.getByRole('button', { name: /use \$7\.99/i }));
    expect(reset).toHaveBeenCalledOnce();
  });
});
