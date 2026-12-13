import React, { useMemo, useState } from 'react';
import { BarChart3, TrendingUp } from 'lucide-react';
import { Order } from '../../../types/order.types.js';
import { formatCurrency } from '../../../utils/formatCurrency.js';
import { buildOrderTrendPoints } from './dashboard.utils.js';

export interface OverviewSplineChartProps {
  events?: Array<{ createdAt: string; totalPrice: number }>;
  orders?: Order[];
  totalRevenue?: number;
  ordersCount?: number;
  avgFulfillmentHours?: number;
}

export const OverviewSplineChart: React.FC<OverviewSplineChartProps> = ({
  events,
  orders = [],
  totalRevenue = 0,
  ordersCount = 0,
  avgFulfillmentHours = 0,
}) => {
  const [chartType, setChartType] = useState<'line' | 'bar'>('line');
  const [metric, setMetric] = useState<'sales' | 'count'>('sales');
  const [rangeDays, setRangeDays] = useState<7 | 14>(7);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const { points, linePath, areaPath, hasData, windowTotalSales, windowTotalOrders } = useMemo(() => {
    const source = events && events.length > 0
      ? events
      : orders.filter((o) => !['CANCELLED', 'REFUNDED'].includes(o.status));
    return buildOrderTrendPoints(source, rangeDays, metric, chartType);
  }, [events, orders, rangeDays, metric, chartType]);

  const barWidth = Math.max(10, Math.min(28, Math.floor(260 / Math.max(1, points.length))));
  const activePoint = activeIdx !== null ? points[activeIdx] : null;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between h-full">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Revenue &amp; Orders Trend</h3>
            <p className="text-[11px] text-slate-500">
              Last {rangeDays}d: <strong className="text-slate-800">{formatCurrency(windowTotalSales)}</strong> across{' '}
              <strong className="text-slate-800">{windowTotalOrders}</strong> orders
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-[11px] font-semibold">
              {(['sales', 'count'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={metric === m}
                  onClick={() => setMetric(m)}
                  className={`px-2 py-0.5 rounded-md transition-colors ${metric === m ? 'bg-white text-primary shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                >
                  {m === 'sales' ? 'Revenue' : 'Orders'}
                </button>
              ))}
            </div>

            <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-[11px] font-semibold">
              {([7, 14] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={rangeDays === d}
                  onClick={() => { setRangeDays(d); setActiveIdx(null); }}
                  className={`px-2 py-0.5 rounded-md transition-colors ${rangeDays === d ? 'bg-white text-primary shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                >
                  {d}D
                </button>
              ))}
            </div>

            <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              <button
                type="button"
                aria-label="Line chart view"
                aria-pressed={chartType === 'line'}
                onClick={() => setChartType('line')}
                className={`p-1 rounded-md transition-colors ${chartType === 'line' ? 'bg-white text-primary shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Bar chart view"
                aria-pressed={chartType === 'bar'}
                onClick={() => setChartType('bar')}
                className={`p-1 rounded-md transition-colors ${chartType === 'bar' ? 'bg-white text-primary shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-extrabold text-slate-900 font-mono tracking-tight">{formatCurrency(totalRevenue)}</span>
              <span className="text-xs font-semibold text-primary">All-Time Paid ({ordersCount})</span>
            </div>
            <span className="text-xs text-slate-500">
              Avg Fulfillment: <strong className="font-mono text-slate-800">{avgFulfillmentHours > 0 ? `${Number(avgFulfillmentHours).toFixed(1)}h` : '—'}</strong>
            </span>
          </div>
          {activePoint && (
            <span className="text-xs font-semibold text-primary bg-primary-tint border border-primary/20 px-2.5 py-0.5 rounded-md animate-fade-in">
              {activePoint.label}: {formatCurrency(activePoint.sales)} ({activePoint.count})
            </span>
          )}
        </div>
      </div>

      <div className="w-full h-36 relative pt-2">
        {!hasData ? (
          <div className="h-full rounded-xl border border-dashed border-slate-200 bg-slate-50/60 flex items-center justify-center text-xs text-slate-400">
            No paid order activity in the last {rangeDays} days
          </div>
        ) : (
          <svg className="w-full h-full overflow-visible" viewBox="0 0 340 116" role="img" aria-label="Revenue and orders trend chart">
            <defs>
              <linearGradient id="tealTrendGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0E7C70" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#0E7C70" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            {[20, 50, 80, 108].map((gy) => (
              <line key={gy} x1="16" y1={gy} x2="324" y2={gy} stroke="#e2e8f0" strokeWidth="1" strokeDasharray={gy === 108 ? undefined : '3 3'} />
            ))}
            {chartType === 'line' ? (
              <>
                <path d={areaPath} fill="url(#tealTrendGrad)" />
                <path d={linePath} fill="none" stroke="#0E7C70" strokeWidth="2.4" strokeLinecap="round" />
                {points.map((pt, i) => (
                  <circle
                    key={pt.key}
                    cx={pt.x}
                    cy={pt.y}
                    r={activeIdx === i ? 5 : 3.5}
                    fill={activeIdx === i ? '#0E7C70' : '#FFFFFF'}
                    stroke="#0E7C70"
                    strokeWidth="2.2"
                    tabIndex={0}
                    aria-label={`${pt.label}: ${formatCurrency(pt.sales)}, ${pt.count} orders`}
                    className="cursor-pointer transition-all focus:outline-none"
                    onMouseEnter={() => setActiveIdx(i)}
                    onMouseLeave={() => setActiveIdx(null)}
                    onFocus={() => setActiveIdx(i)}
                    onBlur={() => setActiveIdx(null)}
                  />
                ))}
              </>
            ) : (
              points.map((pt, i) => {
                const h = Math.max(pt.val > 0 ? 4 : 0, 108 - pt.y);
                return (
                  <rect
                    key={pt.key}
                    x={pt.x - barWidth / 2}
                    y={108 - h}
                    width={barWidth}
                    height={h}
                    rx={4}
                    fill={activeIdx === i ? '#0A6B61' : '#0E7C70'}
                    fillOpacity={activeIdx === null || activeIdx === i ? 0.92 : 0.45}
                    tabIndex={0}
                    aria-label={`${pt.label}: ${formatCurrency(pt.sales)}, ${pt.count} orders`}
                    className="cursor-pointer transition-all focus:outline-none"
                    onMouseEnter={() => setActiveIdx(i)}
                    onMouseLeave={() => setActiveIdx(null)}
                    onFocus={() => setActiveIdx(i)}
                    onBlur={() => setActiveIdx(null)}
                  />
                );
              })
            )}
          </svg>
        )}
      </div>

      <div className="flex justify-between items-center text-[10px] font-semibold text-slate-400 px-2 pt-2 border-t border-slate-100 mt-1 select-none">
        {points.filter((_, i) => rangeDays === 7 || i % 2 === 0 || i === points.length - 1).map((pt, idx, arr) => (
          <span key={pt.key} className={idx === arr.length - 1 ? 'text-primary font-bold' : ''}>
            {pt.shortLabel}
          </span>
        ))}
      </div>
    </div>
  );
};
