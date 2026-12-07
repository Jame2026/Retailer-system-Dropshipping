import React, { useMemo, useState } from 'react';
import { Order } from '../../../types/order.types.js';

export interface OverviewSplineChartProps {
  orders?: Order[];
  totalRevenue?: number;
  ordersCount?: number;
  avgFulfillmentHours?: number;
}

export const OverviewSplineChart: React.FC<OverviewSplineChartProps> = ({
  orders = [],
  totalRevenue = 0,
  ordersCount = 0,
  avgFulfillmentHours = 0,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const buckets = useMemo(() => {
    const days: Array<{ key: string; label: string; sales: number; count: number }> = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = i === 0 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' });
      days.push({ key, label, sales: 0, count: 0 });
    }
    for (const o of orders) {
      if (o.status === 'CANCELLED') continue;
      const dayKey = new Date(o.createdAt).toISOString().slice(0, 10);
      const bucket = days.find((b) => b.key === dayKey);
      if (bucket) {
        bucket.sales += Number(o.totalPrice || 0);
        bucket.count += 1;
      }
    }
    return days;
  }, [orders]);

  const maxSales = Math.max(10, ...buckets.map((b) => b.sales));
  const points = buckets.map((b, i) => ({
    ...b,
    x: 20 + (i * 280) / 6,
    y: 100 - (b.sales / maxSales) * 78,
  }));

  const linePath = points
    .map((pt, i) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = points[i - 1];
      const cx = (prev.x + pt.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
    })
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x} 112 L ${points[0].x} 112 Z`;
  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-bold text-slate-900">7-Day Revenue Trend</h3>
        {activePoint ? (
          <span className="text-xs font-semibold text-[#0E8478] bg-[#f0faf9] px-2.5 py-0.5 rounded-md animate-fade-in">
            {activePoint.label}: ${activePoint.sales.toFixed(2)} ({activePoint.count} orders)
          </span>
        ) : (
          <span className="text-[11px] font-medium text-slate-500">{ordersCount} Total Orders</span>
        )}
      </div>

      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 mb-3">
        <div className="flex items-baseline gap-1.5">
          <span className="text-xl font-extrabold text-slate-900 font-mono tracking-tight">
            ${Number(totalRevenue).toFixed(2)}
          </span>
          <span className="text-xs font-semibold text-[#0E8478]">Total Sales</span>
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-xs font-bold text-slate-600 font-mono">{Number(avgFulfillmentHours).toFixed(1)}h</span>
          <span className="text-[11px] text-slate-500">Avg. Fulfillment</span>
        </div>
      </div>

      <div className="w-full h-28 relative">
        <svg className="w-full h-full overflow-visible" viewBox="0 0 320 116" preserveAspectRatio="none">
          <defs>
            <linearGradient id="tealTrendGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0E8478" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#0E8478" stopOpacity="0.0" />
            </linearGradient>
          </defs>
          <path d={areaPath} fill="url(#tealTrendGrad)" />
          <path d={linePath} fill="none" stroke="#0E8478" strokeWidth="2.4" strokeLinecap="round" />
          {points.map((pt, i) => (
            <circle
              key={pt.key}
              cx={pt.x}
              cy={pt.y}
              r={hoveredIdx === i ? '5' : '3.5'}
              fill={hoveredIdx === i ? '#0E8478' : '#FFFFFF'}
              stroke="#0E8478"
              strokeWidth="2.2"
              className="cursor-pointer transition-all"
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
            />
          ))}
        </svg>
      </div>

      <div className="flex justify-between items-center text-[10px] font-semibold text-slate-400 px-2 pt-2 border-t border-slate-100 mt-1 select-none">
        {points.map((pt, idx) => (
          <span key={pt.key} className={idx === points.length - 1 ? 'text-[#0E8478] font-bold' : ''}>
            {pt.label}
          </span>
        ))}
      </div>
    </div>
  );
};
