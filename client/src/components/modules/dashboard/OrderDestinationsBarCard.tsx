import React from 'react';
import { Globe } from 'lucide-react';
import { formatCurrency } from '../../../utils/formatCurrency.js';

export interface CountryStatItem {
  code: string;
  count: number;
  revenue: number;
}

export interface OrderDestinationsBarCardProps {
  countryStats: CountryStatItem[];
  selectedCountry: string;
  onSelectCountry: (code: string) => void;
}

export const OrderDestinationsBarCard: React.FC<OrderDestinationsBarCardProps> = ({
  countryStats,
  selectedCountry,
  onSelectCountry,
}) => {
  const maxCount = Math.max(1, ...countryStats.map((c) => c.count));

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary-tint text-primary-dark flex items-center justify-center">
            <Globe className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Top Destinations</h3>
            <p className="text-[11px] text-slate-500">Order volume by shipping region</p>
          </div>
        </div>
        {selectedCountry && (
          <button
            type="button"
            onClick={() => onSelectCountry('')}
            className="text-[11px] font-semibold text-primary-dark hover:underline"
          >
            All regions
          </button>
        )}
      </div>

      {countryStats.length === 0 ? (
        <p className="text-xs text-slate-400 py-4 text-center">No regional order data yet.</p>
      ) : (
        <div className="space-y-2.5">
          {countryStats.map((item) => {
            const pct = Math.round((item.count / maxCount) * 100);
            const active = selectedCountry === item.code;
            return (
              <button
                key={item.code}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectCountry(active ? '' : item.code)}
                className={`w-full text-left p-2 rounded-xl border transition-colors ${
                  active ? 'bg-primary-tint border-primary/30' : 'border-transparent hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-bold text-slate-900 font-mono">{item.code}</span>
                  <span className="text-[11px] text-slate-600 font-mono">
                    {item.count} {item.count === 1 ? 'order' : 'orders'} · <strong className="text-slate-900">{formatCurrency(item.revenue)}</strong>
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${pct}%` }} />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
