import { formatCurrency } from "../../utils/formatCurrency";
import { ShieldCheck, ArrowRight } from "lucide-solid";
import { ParentComponent } from "solid-js";
export interface CartFooterProps {
  subtotal: number;
  isCheckingOut: boolean;
  onCheckout: () => void;
}
export const CartFooter: ParentComponent<CartFooterProps> = __props => {
  return <div class="p-5 border-t border-slate-200 bg-slate-50 space-y-4">
      <div class="space-y-1.5 text-xs">
        <div class="flex items-center justify-between text-slate-600">
          <span>Subtotal</span>
          <span class="font-mono font-semibold text-slate-900">{formatCurrency(__props.subtotal)}</span>
        </div>
        <div class="flex items-center justify-between text-slate-600">
          <span>Standard Shipping</span>
          <span class="font-mono text-teal-700 font-semibold">$4.99</span>
        </div>
        <div class="flex items-center justify-between text-sm font-black text-slate-900 pt-2 border-t border-slate-200">
          <span>Total</span>
          <span class="font-mono text-teal-700">{formatCurrency(__props.subtotal + 4.99)}</span>
        </div>
      </div>

      <button onClick={__props.onCheckout} disabled={__props.isCheckingOut} class="w-full py-3.5 px-4 bg-teal-600 hover:bg-teal-500 text-white font-black text-xs uppercase tracking-widest rounded-xl transition-all shadow-md flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 cursor-pointer">
        {__props.isCheckingOut ? <span>Processing Order...</span> : <>
            <span>Place Order</span>
            <ArrowRight class="w-4 h-4" />
          </>}
      </button>

      <div class="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 font-medium">
        <ShieldCheck class="w-3.5 h-3.5 text-teal-600" />
        <span>6-Hour Change or Cancel Protection</span>
      </div>
    </div>;
};
