import React from 'react';
import { Link } from 'react-router-dom';
import { RotateCw, Wallet, Settings } from 'lucide-react';

export interface PlatformHealthCardProps {
  connected?: boolean;
  balanceAmount?: number;
  openId?: string | number | null;
  isSyncing?: boolean;
  isLoadingBalance?: boolean;
  onRefresh?: () => void;
}

export const PlatformHealthCard: React.FC<PlatformHealthCardProps> = ({
  connected = false,
  balanceAmount = 0.0,
  openId = '—',
  isSyncing = false,
  isLoadingBalance = false,
  onRefresh,
}) => {
  const isLowBalance = !isLoadingBalance && balanceAmount < 25;

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Platform Health</h2>
        <div className="flex flex-wrap items-center gap-6 md:gap-12">
          <div className="flex items-center gap-3.5">
            <div className={`w-11 h-10 rounded-xl font-extrabold text-base flex items-center justify-center shadow-sm tracking-tight ${connected ? 'bg-primary text-on-primary' : 'bg-amber-600 text-white'}`}>
              CJ
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900">
                  {connected ? 'Live Connected' : 'Connection Attention Needed'}
                </span>
                <span className={`w-2 h-2 rounded-full ${connected ? 'bg-primary animate-pulse' : 'bg-amber-500'}`} />
              </div>
              <p className="text-[11px] text-slate-500 font-mono">Supplier ID: #{openId || '—'}</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-primary-tint border border-primary/20 text-primary-dark flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              {isLoadingBalance ? (
                <div className="h-7 w-24 rounded-lg bg-slate-200 animate-pulse mb-1" />
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-black text-slate-900 font-mono tracking-tight">
                    ${Number(balanceAmount).toFixed(2)}
                  </span>
                  {isLowBalance && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                      Low Balance
                    </span>
                  )}
                </div>
              )}
              <p className="text-[11px] text-slate-500">Available CJ Wallet</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Link
          to="/admin/settings#credentials"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-primary text-xs font-semibold text-slate-600 hover:text-primary-dark transition-colors"
        >
          <Settings className="w-3.5 h-3.5" /> Credentials
        </Link>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={isSyncing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-primary-tint hover:border-primary text-xs font-semibold text-slate-700 hover:text-primary-dark transition-all cursor-pointer disabled:opacity-50"
            title="Refresh CJ Supplier Balance & Health"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-primary-dark' : ''}`} />
            <span>{isSyncing ? 'Checking...' : 'Check Ping'}</span>
          </button>
        )}
      </div>
    </section>
  );
};
