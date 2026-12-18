import React from 'react';
import { RotateCcw } from 'lucide-react';
import { formatCurrency } from '../../../utils/formatCurrency.js';

export interface SkuPriceSummaryProps {
  productCost: number;
  shippingCost: number;
  sellingPrice: number;
  formulaPrice: number;
  onResetPrice: () => void;
}

const toCents = (value: number) => Math.round((Number.isFinite(value) ? value : 0) * 100);

/** Read-only price breakdown: cost lines, the selling price, then profit and margin. */
export const SkuPriceSummary: React.FC<SkuPriceSummaryProps> = ({
  productCost, shippingCost, sellingPrice, formulaPrice, onResetPrice,
}) => {
  const costCents = toCents(productCost) + toCents(shippingCost);
  const sellCents = toCents(sellingPrice);
  const profitCents = sellCents - costCents;
  const margin = sellCents > 0 ? Math.round((profitCents / sellCents) * 100) : 0;
  const loss = profitCents < 0;
  const showReset = toCents(formulaPrice) !== sellCents && formulaPrice > 0;

  return (
    <div className="grid gap-4 rounded-xl border border-line bg-surface/60 p-4 sm:grid-cols-[1fr_auto] sm:items-stretch">
      <dl className="space-y-1.5 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-slate-500">Product cost</dt>
          <dd className="font-medium tabular-nums text-slate-800">{formatCurrency(costOf(productCost))}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-slate-500">Supplier shipping</dt>
          <dd className="font-medium tabular-nums text-slate-800">{formatCurrency(costOf(shippingCost))}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-line pt-1.5">
          <dt className="font-semibold text-slate-700">Your cost</dt>
          <dd className="font-semibold tabular-nums text-slate-900">{formatCurrency(costCents / 100)}</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="font-semibold text-slate-700">Selling price</dt>
          <dd className="flex items-center gap-2">
            {showReset && (
              <button
                type="button"
                onClick={onResetPrice}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary-dark hover:underline"
                title="Go back to the price from the markup formula"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" /> Use {formatCurrency(formulaPrice)}
              </button>
            )}
            <span className="font-semibold tabular-nums text-slate-900">{formatCurrency(sellCents / 100)}</span>
          </dd>
        </div>
      </dl>

      <div
        className={`flex flex-col justify-center rounded-lg px-5 py-3 text-center sm:min-w-[150px] ${
          loss ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
        }`}
        aria-live="polite"
      >
        <span className="text-xs font-semibold uppercase tracking-wide">{loss ? 'Loss per order' : 'Profit per order'}</span>
        <span className="mt-1 text-2xl font-bold tabular-nums">
          {loss ? '−' : '+'}{formatCurrency(Math.abs(profitCents) / 100)}
        </span>
        <span className="text-xs font-medium">{margin}% margin</span>
      </div>
    </div>
  );
};

function costOf(value: number): number {
  return toCents(value) / 100;
}
