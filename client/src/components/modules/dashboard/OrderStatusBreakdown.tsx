import React from 'react';
import { MoreHorizontal, TrendingUp } from 'lucide-react';

export interface OrderStatusBreakdownProps {
  counts: Record<string, number>;
  total: number;
}

const STATUS_META: Record<string, { label: string; fill: string; dot: string }> = {
  PENDING_HOLD: { label: 'On Hold', fill: '#D97706', dot: 'bg-amber-500' },
  DISPATCHED_TO_SUPPLIER: { label: 'Processing', fill: '#0284C7', dot: 'bg-sky-500' },
  SUPPLIER_PROCESSING: { label: 'Supplier', fill: '#6366F1', dot: 'bg-indigo-500' },
  SHIPPED: { label: 'Shipped', fill: '#15803D', dot: 'bg-emerald-600' },
  DELIVERED: { label: 'Delivered', fill: '#064E3B', dot: 'bg-emerald-800' },
  FAILED_BILLING: { label: 'Failed', fill: '#DC2626', dot: 'bg-red-600' },
  CANCELLED: { label: 'Cancelled', fill: '#64748B', dot: 'bg-slate-500' },
  MANUAL_REVIEW: { label: 'Review', fill: '#7C3AED', dot: 'bg-violet-600' },
};

export const OrderStatusBreakdown: React.FC<OrderStatusBreakdownProps> = ({ counts, total }) => {
  const segments = Object.entries(counts)
    .filter(([, v]) => v > 0)
    .map(([key, value]) => ({
      key,
      value,
      pct: total > 0 ? Math.round((value / total) * 100) : 0,
      ...(STATUS_META[key] || { label: key, fill: '#94A3B8', dot: 'bg-slate-400' }),
    }))
    .sort((a, b) => b.value - a.value);

  const radius = 46;
  const circ = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-slate-900">Order Breakdown</h3>
        <button type="button" className="text-slate-300 hover:text-slate-500 cursor-pointer">
          <MoreHorizontal className="w-5 h-5" />
        </button>
      </div>

      <div className="flex items-center gap-5 flex-1">
        <div className="relative w-28 h-28 shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 108 108">
            <circle cx="54" cy="54" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="12" />
            {segments.map((seg) => {
              const dash = (seg.pct / 100) * circ;
              const el = (
                <circle key={seg.key} cx="54" cy="54" r={radius} fill="none" stroke={seg.fill}
                  strokeWidth="12" strokeDasharray={`${dash} ${circ - dash}`}
                  strokeDashoffset={-offset} className="transition-all duration-500"
                />
              );
              offset += dash;
              return el;
            })}
          </svg>
          {segments[0] && (
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-black text-slate-900">{segments[0].pct}%</span>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 text-xs min-w-0">
          {segments.slice(0, 5).map((seg) => (
            <div key={seg.key} className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${seg.dot} shrink-0`} />
              <span className="text-slate-600 truncate">{seg.label}</span>
              <span className="text-slate-400 ml-auto font-mono">{seg.pct}%</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 px-3 py-2.5 bg-emerald-50 rounded-xl flex items-center gap-2 text-xs font-medium text-emerald-700">
        <TrendingUp className="w-3.5 h-3.5 shrink-0" />
        <span>{total} total orders tracked</span>
      </div>
    </div>
  );
};
