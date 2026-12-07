import React from 'react';
import { MoreHorizontal, TrendingUp } from 'lucide-react';

export interface FulfillmentGaugeProps {
  shippedCount: number;
  totalCount: number;
}

export const FulfillmentGauge: React.FC<FulfillmentGaugeProps> = ({ shippedCount, totalCount }) => {
  const percent = totalCount > 0 ? Math.round((shippedCount / totalCount) * 100) : 0;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const filled = (percent / 100) * circumference;

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-bold text-slate-900">Achievement</h3>
        <button type="button" className="text-slate-300 hover:text-slate-500 cursor-pointer">
          <MoreHorizontal className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 flex justify-center items-center py-3">
        <div className="relative w-32 h-32">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
            <circle cx="60" cy="60" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="10" />
            <circle
              cx="60" cy="60" r={radius} fill="none"
              stroke="#0E8478"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={`${filled} ${circumference}`}
              className="transition-all duration-700"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-3xl font-black text-[#0E8478] font-mono">{percent}%</span>
          </div>
        </div>
      </div>

      <div className="px-3 py-2.5 bg-emerald-50 rounded-xl flex items-center gap-2 text-xs font-medium text-emerald-700 mt-auto">
        <TrendingUp className="w-3.5 h-3.5 shrink-0" />
        <span>{shippedCount} of {totalCount} orders fulfilled</span>
      </div>
    </div>
  );
};
