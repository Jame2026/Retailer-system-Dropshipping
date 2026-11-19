import { CreditCard, ExternalLink, Zap } from "lucide-solid";
import { Button } from "../../common/Button";
import { AnimatedCounter } from "../../common/AnimatedCounter";
import { mergeProps, ParentComponent } from "solid-js";
export interface BillingBalanceAlertProps {
  cjBalanceUsd?: number;
  openId?: number | string | null;
  connected?: boolean;
}
export const BillingBalanceAlert: ParentComponent<BillingBalanceAlertProps> = __props => {
  const __propsWithDefaults = mergeProps({
    cjBalanceUsd: 0.0,
    openId: '59360',
    connected: true
  } as const, __props);
  return <div class="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700">
          <Zap class="w-5 h-5" />
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h4 class="text-sm font-bold text-slate-900">CJ Dropshipping Gateway</h4>
            <span class="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              {__propsWithDefaults.connected ? 'LIVE CONNECTED' : 'OFFLINE'}
            </span>
          </div>
          <p class="text-xs text-slate-500 font-mono mt-0.5">
            OpenID: {__propsWithDefaults.openId || '59360'} • Daily Quota: 50,000 pts
          </p>
        </div>
      </div>

      <div class="flex items-center gap-4">
        <div class="text-right">
          <p class="text-[10px] text-slate-400 uppercase font-bold tracking-wider">CJ Wallet</p>
          <p class="text-base font-extrabold text-slate-900 font-mono">
            <AnimatedCounter value={__propsWithDefaults.cjBalanceUsd} prefix="$" decimals={2} suffix=" USD" />
          </p>
        </div>
        <a href="https://cjdropshipping.com/myCJ.html#/myCJWallet" target="_blank" rel="noreferrer">
          <Button variant="outline" size="sm" className="h-9 text-xs border-slate-200 hover:border-teal-500 hover:text-teal-700">
            <CreditCard class="w-3.5 h-3.5" />
            Top Up
            <ExternalLink class="w-3 h-3 text-slate-400" />
          </Button>
        </a>
      </div>
    </div>;
};
