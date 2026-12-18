import React from 'react';
import { RefreshCw, X, Zap } from 'lucide-react';

export interface OrdersBulkBarProps {
  selectedCount: number;
  busy: boolean;
  onBulkRelease: () => void;
  onBulkSync: () => void;
  onClear: () => void;
}

export const OrdersBulkBar: React.FC<OrdersBulkBarProps> = ({
  selectedCount, busy, onBulkRelease, onBulkSync, onClear,
}) => {
  if (selectedCount === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-primary-tint border border-primary/30 text-xs animate-fade-in">
      <span className="font-semibold text-primary-dark">
        {selectedCount} {selectedCount === 1 ? 'order' : 'orders'} selected
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBulkRelease}
          disabled={busy}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-on-primary font-semibold disabled:opacity-50 transition-colors"
        >
          <Zap className="w-3.5 h-3.5" /> Release Holds
        </button>
        <button
          type="button"
          onClick={onBulkSync}
          disabled={busy}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-primary text-slate-700 hover:text-primary-dark font-semibold disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /> Sync CJ
        </button>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-slate-500 hover:text-slate-900"
          aria-label="Clear selection"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
