import React, { useMemo, useState } from 'react';

export interface OrderStatusSlice {
  key: string;
  label: string;
  count: number;
  color: string;
  filterKey: string;
}

export interface OrderStatusDonutChartProps {
  counts: Record<string, number>;
  activeFilter: string;
  onSelectFilter: (filterKey: string) => void;
}

export const OrderStatusDonutChart: React.FC<OrderStatusDonutChartProps> = ({
  counts,
  activeFilter,
  onSelectFilter,
}) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const slices = useMemo<OrderStatusSlice[]>(() => {
    const items: OrderStatusSlice[] = [
      { key: 'DELIVERED', label: 'Delivered', count: counts.DELIVERED || 0, color: '#059669', filterKey: 'DELIVERED' },
      { key: 'SHIPPED', label: 'Shipped', count: counts.SHIPPED || 0, color: '#1F1A14', filterKey: 'SHIPPED' },
      { key: 'PROCESSING', label: 'Processing', count: counts.PROCESSING || 0, color: '#8A5A0B', filterKey: 'PROCESSING' },
      { key: 'HOLD', label: '6h Safety Hold', count: (counts.PENDING_HOLD || 0) + (counts.HOLD_EXPIRED || 0), color: '#f59e0b', filterKey: 'HOLD' },
      { key: 'ISSUES', label: 'Needs Review', count: (counts.FAILED_BILLING || 0) + (counts.MANUAL_REVIEW || 0), color: '#ef4444', filterKey: 'ISSUES' },
      { key: 'CANCELLED', label: 'Cancelled', count: counts.CANCELLED || 0, color: '#94a3b8', filterKey: 'CANCELLED' },
    ];
    return items.filter((s) => s.count > 0);
  }, [counts]);

  const total = slices.reduce((sum, s) => sum + s.count, 0);
  const r = 42;
  const circumference = 2 * Math.PI * r;

  const arcSlices = useMemo(() => {
    let offset = 0;
    return slices.map((s) => {
      const length = total > 0 ? (s.count / total) * circumference : 0;
      const segment = { ...s, length, offset, pct: total > 0 ? Math.round((s.count / total) * 100) : 0 };
      offset += length;
      return segment;
    });
  }, [slices, total, circumference]);

  const focused = arcSlices.find((s) => s.key === hoveredKey || s.filterKey === activeFilter);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between h-full">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Order Pipeline Mix</h3>
          <p className="text-[11px] text-slate-500">Click any status to filter Recent Orders</p>
        </div>
        {activeFilter && (
          <button
            type="button"
            onClick={() => onSelectFilter('')}
            className="text-[11px] font-semibold text-primary-dark bg-primary-tint border border-primary/25 px-2 py-0.5 rounded-full hover:bg-primary hover:text-on-primary transition-colors"
          >
            Clear filter ×
          </button>
        )}
      </div>

      {total === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-10 text-center text-xs text-slate-400">
          <div className="w-24 h-24 rounded-full border-8 border-slate-100 mb-3" />
          No orders recorded yet
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-5 my-auto">
          <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90" role="img" aria-label="Order pipeline status breakdown chart">
              <circle cx="55" cy="55" r={r} fill="none" stroke="#f1f5f9" strokeWidth="14" />
              {arcSlices.map((s) => {
                const isSelected = activeFilter === s.filterKey;
                const isDimmed = (hoveredKey && hoveredKey !== s.key) || (activeFilter && !isSelected);
                return (
                  <circle
                    key={s.key}
                    cx="55"
                    cy="55"
                    r={r}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={isSelected || hoveredKey === s.key ? 16 : 14}
                    strokeDasharray={`${s.length} ${circumference}`}
                    strokeDashoffset={-s.offset}
                    opacity={isDimmed ? 0.35 : 1}
                    tabIndex={0}
                    role="button"
                    aria-label={`Filter by ${s.label}: ${s.count} (${s.pct}%)`}
                    className="cursor-pointer transition-all duration-200 focus:outline-none"
                    onMouseEnter={() => setHoveredKey(s.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                    onClick={() => onSelectFilter(isSelected ? '' : s.filterKey)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectFilter(isSelected ? '' : s.filterKey);
                      }
                    }}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
              <span className="text-xl font-black text-slate-900 font-mono leading-none">
                {focused ? focused.count : total}
              </span>
              <span className="text-[10px] font-semibold text-slate-500 mt-1 truncate max-w-[78px]">
                {focused ? `${focused.pct}% ${focused.label}` : 'Total Orders'}
              </span>
            </div>
          </div>

          <div className="flex-1 w-full space-y-1.5">
            {arcSlices.map((s) => {
              const isSelected = activeFilter === s.filterKey;
              return (
                <button
                  key={s.key}
                  type="button"
                  aria-pressed={isSelected}
                  onMouseEnter={() => setHoveredKey(s.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  onClick={() => onSelectFilter(isSelected ? '' : s.filterKey)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                    isSelected ? 'bg-primary-tint border border-primary/30 font-semibold text-primary-dark' : 'hover:bg-slate-50 text-slate-700 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                    <span className="truncate">{s.label}</span>
                  </span>
                  <span className="font-mono text-[11px] font-bold text-slate-900 shrink-0 ml-2">
                    {s.count} <span className="text-slate-400 font-normal">({s.pct}%)</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
