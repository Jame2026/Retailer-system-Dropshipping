import React from 'react';
import { MoreHorizontal, RotateCw, TrendingUp } from 'lucide-react';

export interface PlatformHealthCardProps {
  balanceAmount?: number;
  openId?: string | number | null;
  isSyncing?: boolean;
  isLoadingBalance?: boolean;
  onRefresh?: () => void;
}

export const PlatformHealthCard: React.FC<PlatformHealthCardProps> = ({
  balanceAmount = 0.0,
  openId = '59360',
  isSyncing = false,
  isLoadingBalance = false,
  onRefresh,
}) => (
  <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col">
    <div className="flex items-center justify-between mb-4">
      <h3 className="text-sm font-bold text-slate-900">Supplier Status</h3>
      <button type="button" className="text-slate-300 hover:text-slate-500 cursor-pointer">
        <MoreHorizontal className="w-5 h-5" />
      </button>
    </div>

    <div className="flex items-center gap-3 mb-4">
      <div className="w-10 h-10 rounded-xl bg-[#15803D] text-white font-extrabold text-sm flex items-center justify-center shadow-xs shrink-0">
        CJ
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-slate-900">Live Connected</span>
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        </div>
        <p className="text-[11px] text-slate-500 font-mono truncate">ID: #{openId}</p>
      </div>
    </div>

    <div className="flex items-center gap-3 mb-4">
      <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
        <svg className="w-5 h-5 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="2" y="6" width="20" height="13" rx="2.5" fill="#E5E7EB" stroke="#6B7280" />
          <path d="M2 10h20" stroke="#6B7280" />
          <rect x="14" y="12" width="5" height="4" rx="1.5" fill="#FFF" stroke="#6B7280" />
        </svg>
      </div>
      <div>
        {isLoadingBalance ? (
          <div className="h-6 w-20 rounded bg-slate-200 animate-pulse mb-0.5" />
        ) : (
          <span className="text-xl font-black text-slate-900 font-mono tracking-tight">
            ${Number(balanceAmount).toFixed(2)}
          </span>
        )}
        <p className="text-[11px] text-slate-500">Available Balance</p>
      </div>
    </div>

    {onRefresh && (
      <button type="button" onClick={onRefresh} disabled={isSyncing}
        className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-600 transition-all cursor-pointer disabled:opacity-50 mb-3"
      >
        <RotateCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-emerald-600' : ''}`} />
        <span>{isSyncing ? 'Checking...' : 'Check Ping'}</span>
      </button>
    )}

    <div className="px-3 py-2.5 bg-emerald-50 rounded-xl flex items-center gap-2 text-xs font-medium text-emerald-700 mt-auto">
      <TrendingUp className="w-3.5 h-3.5 shrink-0" />
      <span>Supplier connected &amp; healthy</span>
    </div>
  </div>
);
