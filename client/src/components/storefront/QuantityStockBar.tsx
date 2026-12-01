import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency.js';

export interface QuantityStockBarProps {
  quantity: number;
  onChangeQuantity: (qty: number) => void;
  stockCount?: number;
  unitPrice: number;
}

export const QuantityStockBar: React.FC<QuantityStockBarProps> = ({
  quantity,
  onChangeQuantity,
  stockCount,
  unitPrice,
}) => {
  const maxQuantity = stockCount !== undefined ? Math.max(0, stockCount) : 99;
  const isOutOfStock = stockCount !== undefined && stockCount <= 0;

  const clampQty = (next: number) => {
    if (maxQuantity <= 0) {
      onChangeQuantity(1);
      return;
    }
    const safe = Number.isFinite(next) ? Math.floor(next) : 1;
    onChangeQuantity(Math.min(maxQuantity, Math.max(1, safe)));
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
      <div className="flex items-center gap-3">
        <span className="text-xs font-bold text-slate-700">Quantity</span>
        <div className="inline-flex items-center border border-slate-300 rounded-xl bg-slate-50 overflow-hidden">
          <button
            type="button"
            aria-label="Decrease quantity"
            disabled={isOutOfStock || quantity <= 1}
            onClick={() => clampQty(quantity - 1)}
            className="px-2.5 py-1.5 text-slate-600 hover:bg-slate-200/60 disabled:opacity-40"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <input
            type="number"
            aria-label="Quantity"
            min={1}
            max={maxQuantity || 1}
            disabled={isOutOfStock}
            value={quantity}
            onChange={(e) => clampQty(Number(e.target.value))}
            className="w-11 text-center text-xs font-mono font-bold bg-transparent text-slate-900 focus:outline-none [appearance:textfield]"
          />
          <button
            type="button"
            aria-label="Increase quantity"
            disabled={isOutOfStock || quantity >= maxQuantity}
            onClick={() => clampQty(quantity + 1)}
            className="px-2.5 py-1.5 text-slate-600 hover:bg-slate-200/60 disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 text-[11px]">
        {quantity > 1 && !isOutOfStock && (
          <span className="font-mono font-bold text-slate-700">
            Total: {formatCurrency(unitPrice * quantity)}
          </span>
        )}
        <span
          className={`px-2 py-0.5 rounded-full font-semibold ${
            isOutOfStock
              ? 'bg-rose-50 text-rose-700'
              : stockCount !== undefined && stockCount <= 10
              ? 'bg-amber-50 text-amber-800'
              : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {isOutOfStock
            ? 'Out of Stock'
            : stockCount !== undefined
            ? `${stockCount} available`
            : 'In Stock'}
        </span>
      </div>
    </div>
  );
};
