import React, { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency.js';

export interface QuantityStockBarProps {
  quantity: number;
  onChangeQuantity: (qty: number) => void;
  stockCount?: number;
  unitPrice: number;
  loading?: boolean;
}

export const QuantityStockBar: React.FC<QuantityStockBarProps> = ({
  quantity,
  onChangeQuantity,
  stockCount,
  unitPrice,
  loading = false,
}) => {
  const maxQuantity = stockCount !== undefined ? Math.max(0, stockCount) : 99;
  const isOutOfStock = stockCount !== undefined && stockCount <= 0;
  const isUnavailable = loading || isOutOfStock;
  const [draft, setDraft] = useState(String(quantity));

  useEffect(() => {
    setDraft(String(quantity));
  }, [quantity]);

  const clampQty = (next: number) => {
    if (isUnavailable) return;
    if (maxQuantity <= 0) {
      onChangeQuantity(1);
      setDraft('1');
      return;
    }
    const safe = Number.isFinite(next) ? Math.floor(next) : 1;
    const clamped = Math.min(maxQuantity, Math.max(1, safe));
    onChangeQuantity(clamped);
    setDraft(String(clamped));
  };

  const handleInputChange = (val: string) => {
    if (isUnavailable) return;
    if (!/^\d*$/.test(val)) return;
    setDraft(val);
    if (val !== '') {
      const parsed = Number(val);
      if (Number.isFinite(parsed) && parsed >= 1) {
        onChangeQuantity(Math.min(Math.max(1, maxQuantity), parsed));
      }
    }
  };

  const commitDraft = () => {
    if (isUnavailable) return;
    const parsed = Number(draft);
    clampQty(draft === '' || !Number.isFinite(parsed) ? 1 : parsed);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
      <div className="flex items-center gap-3">
        <span className="text-xs font-bold text-slate-700">Quantity</span>
        <div className="inline-flex items-center border border-slate-300 rounded-xl bg-slate-50 overflow-hidden">
          <button
            type="button"
            aria-label="Decrease quantity"
            disabled={isUnavailable || quantity <= 1}
            onClick={() => clampQty(quantity - 1)}
            className="px-2.5 py-1.5 text-slate-600 hover:bg-slate-200/60 disabled:opacity-40"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <input
            type="text"
            inputMode="numeric"
            aria-label="Quantity"
            disabled={isUnavailable}
            value={draft}
            onChange={(e) => handleInputChange(e.target.value)}
            onBlur={commitDraft}
            className="w-11 text-center text-xs font-mono font-bold bg-transparent text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 rounded-md"
          />
          <button
            type="button"
            aria-label="Increase quantity"
            disabled={isUnavailable || quantity >= maxQuantity}
            onClick={() => clampQty(quantity + 1)}
            className="px-2.5 py-1.5 text-slate-600 hover:bg-slate-200/60 disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs">
        {quantity > 1 && !isUnavailable && (
          <span className="font-mono font-bold text-slate-700">
            Total: {formatCurrency(unitPrice * quantity)}
          </span>
        )}
        <span
          className={`px-2 py-0.5 rounded-full font-semibold ${
            loading
              ? 'bg-slate-100 text-slate-600'
              : isOutOfStock
              ? 'bg-rose-50 text-rose-700'
              : stockCount !== undefined && stockCount <= 10
              ? 'bg-amber-50 text-amber-800'
              : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {loading
            ? 'Checking stock...'
            : isOutOfStock
            ? 'Out of Stock'
            : stockCount !== undefined
            ? `${stockCount} available`
            : 'In Stock'}
        </span>
      </div>
    </div>
  );
};
