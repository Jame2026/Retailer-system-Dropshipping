import React from 'react';
import { Factory, Wallet, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatCurrency } from '../../../utils/formatCurrency.js';
import { CjAccountInfo } from '../../../types/catalog.types.js';

export interface CjStatusBarProps {
  accountInfo: CjAccountInfo | null;
  className?: string;
}

export const CjStatusBar: React.FC<CjStatusBarProps> = ({ accountInfo, className = '' }) => {
  const connected = Boolean(accountInfo?.connected);

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm text-xs ${className}`}
    >
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-primary-tint border border-primary/25 flex items-center justify-center text-primary-dark">
          <Factory className="w-4 h-4" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-900">CJ Dropshipping Open API</span>
            <span
              className={`flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                connected
                  ? 'bg-primary-tint text-primary-dark border-primary/25'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-primary animate-pulse' : 'bg-amber-500'}`} />
              {connected ? 'CONNECTED' : 'CHECK SETTINGS'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-mono">
            OpenID: {accountInfo?.openId || '—'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-50 border border-slate-200">
          <Wallet className="w-3.5 h-3.5 text-primary-dark" />
          <span className="text-slate-500">Wallet:</span>
          <span className="font-mono font-bold text-slate-900">
            {formatCurrency(accountInfo?.balance?.amount || 0)}
          </span>
        </div>

        <Link
          to="/admin/catalog"
          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-primary-tint border border-primary/25 text-primary-dark font-semibold hover:bg-primary hover:text-on-primary transition-colors"
        >
          <span>SKU Mappings</span> <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
};
