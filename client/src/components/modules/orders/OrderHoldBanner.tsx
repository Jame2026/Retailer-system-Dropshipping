import { Button } from "../../common/Button";
import { formatTimeRemaining } from "../../../utils/formatDate";
import { Clock, Send, MapPin, ShieldAlert, CheckCircle2 } from "lucide-solid";
import { createSignal, createEffect, ParentComponent, onCleanup } from "solid-js";
export interface OrderHoldBannerProps {
  holdExpiresAt?: string | Date | null;
  onReleaseNow: () => Promise<void>;
  isReleasing: boolean;
  onEditAddress: () => void;
}
export const OrderHoldBanner: ParentComponent<OrderHoldBannerProps> = __props => {
  const [countdown, setCountdown] = createSignal(formatTimeRemaining(__props.holdExpiresAt));
  createEffect(() => {
    const timer = setInterval(() => {
      setCountdown(formatTimeRemaining(__props.holdExpiresAt));
    }, 1000);
    onCleanup(() => clearInterval(timer));
    return;
  });
  return <div class="rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 via-orange-50/60 to-amber-50/90 p-5 shadow-xs">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-start gap-3.5 max-w-2xl">
          <div class="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm shadow-amber-500/20">
            <Clock class="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="text-base font-extrabold text-slate-900">
                6-Hour Safety Hold Active
              </h3>
              <span class="px-2.5 py-0.5 rounded-full text-xs font-bold font-mono bg-amber-100 text-amber-900 border border-amber-300/80">
                {countdown().isExpired ? 'Ready to Dispatch' : `Releases in ${countdown().formatted}`}
              </span>
            </div>
            <p class="text-xs text-slate-600 mt-1 leading-relaxed">
              This order is paused in the 6-hour protection window so your customer can request address changes or cancellations before payment is charged and sent to the CJ Dropshipping factory.
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2.5 shrink-0">
          <Button variant="outline" size="sm" onClick={__props.onEditAddress} className="text-xs font-semibold bg-white border-amber-300 hover:border-amber-400 text-slate-800">
            <MapPin class="w-3.5 h-3.5 text-amber-600" />
            Edit Address
          </Button>

          <Button variant="primary" size="sm" isLoading={__props.isReleasing} onClick={__props.onReleaseNow} className="text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs">
            <Send class="w-3.5 h-3.5" />
            ⚡ Dispatch Now (Skip Hold)
          </Button>
        </div>
      </div>
    </div>;
};
