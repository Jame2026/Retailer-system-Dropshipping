import React from 'react';
import { MoreHorizontal } from 'lucide-react';

interface KpiCardProps {
  title: string;
  value: string;
  unit?: string;
  changePercent?: number;
  isPositive?: boolean;
}

const KpiCard: React.FC<KpiCardProps> = ({ title, value, unit, changePercent, isPositive = true }) => (
  <div className="bg-white border border-slate-200/80 rounded-2xl p-5 md:p-6 shadow-xs hover:shadow-sm transition-shadow">
    <div className="flex items-center justify-between mb-4">
      <span className="text-sm font-semibold text-slate-500">{title}</span>
      <button type="button" className="text-slate-300 hover:text-slate-500 transition-colors cursor-pointer">
        <MoreHorizontal className="w-5 h-5" />
      </button>
    </div>
    <div className="flex items-baseline gap-2">
      <span className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight font-mono leading-none">
        {value}
      </span>
      {unit && <span className="text-base font-medium text-slate-400">{unit}</span>}
    </div>
    {changePercent !== undefined && (
      <div className="flex items-center gap-2 mt-4 text-xs text-slate-400 font-medium">
        <span>vs last week</span>
        <span className={`px-2 py-0.5 rounded-md font-bold ${
          isPositive ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-500'
        }`}>
          {isPositive ? '↑' : '↓'} {changePercent}%
        </span>
      </div>
    )}
  </div>
);

export interface DashboardKpiRowProps {
  totalRevenue: number;
  totalOrders: number;
  cjBalance: number;
  isLoadingBalance?: boolean;
}

function fmtMoney(n: number): string {
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export const DashboardKpiRow: React.FC<DashboardKpiRowProps> = ({
  totalRevenue,
  totalOrders,
  cjBalance,
  isLoadingBalance,
}) => (
  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
    <KpiCard title="Total Revenue" value={`$${fmtMoney(totalRevenue)}`} changePercent={10} />
    <KpiCard title="Total Orders" value={totalOrders.toLocaleString()} unit="pcs" changePercent={15} />
    <KpiCard
      title="Supplier Balance"
      value={isLoadingBalance ? '—' : `$${fmtMoney(cjBalance)}`}
      changePercent={5}
    />
  </div>
);
