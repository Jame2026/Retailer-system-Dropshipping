import React from 'react';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { FREE_SHIPPING_THRESHOLD } from '../../utils/storeOrders.js';
import { ShieldCheck, ArrowRight, ArrowLeft, Loader2 } from 'lucide-react';

export interface CartFooterProps {
  subtotal: number; shippingFee: number; total?: number; freeShippingThreshold?: number;
  priceVerified?: boolean; isPricing?: boolean; isCheckingOut: boolean;
  step: 'cart' | 'checkout'; onAction: () => void; onBack?: () => void;
}

export const CartFooter: React.FC<CartFooterProps> = ({
  subtotal, shippingFee, total, freeShippingThreshold = FREE_SHIPPING_THRESHOLD,
  priceVerified = true, isPricing = false, isCheckingOut, step, onAction, onBack,
}) => {
  const verified = step === 'checkout' && priceVerified;
  const displayTotal = total ?? subtotal + shippingFee;
  return (
    <div className="p-4 sm:p-5 border-t border-slate-200 bg-white space-y-3.5 shadow-[0_-8px_24px_rgba(15,23,42,0.04)]">
      <div className="space-y-2 text-sm text-slate-600">
        <div className="flex justify-between gap-3"><span>{verified ? 'Subtotal' : 'Subtotal (estimate)'}</span><span className="font-semibold text-slate-900 tabular-nums">{formatCurrency(subtotal)}</span></div>
        <div className="flex justify-between gap-3"><span>Shipping {verified && subtotal >= freeShippingThreshold && <span className="text-[#0a6b61] font-semibold">(Free ${freeShippingThreshold}+)</span>}</span><span className={`font-semibold tabular-nums ${shippingFee === 0 && verified ? 'text-[#0a6b61]' : 'text-slate-900'}`}>{step === 'checkout' && !verified ? (isPricing ? 'Checkingâ€¦' : 'Not confirmed') : shippingFee === 0 ? 'FREE' : formatCurrency(shippingFee)}</span></div>
        <div className="flex justify-between items-center text-base font-bold text-slate-950 pt-2.5 border-t border-slate-200"><span>{verified ? 'Total' : 'Estimated total'}</span><span className="tabular-nums">{step === 'checkout' && !verified ? (isPricing ? 'Verifyingâ€¦' : 'â€”') : formatCurrency(displayTotal)}</span></div>
        {step === 'cart' && <p className="text-xs text-slate-500">Final prices are confirmed at checkout.</p>}
        {step === 'checkout' && !verified && <p className="text-xs text-amber-700" role="status" aria-live="polite">Weâ€™ll confirm current product and shipping prices before your order can be placed.</p>}
      </div>
      <div className="flex gap-2">
        {step === 'checkout' && onBack && <button type="button" onClick={onBack} disabled={isCheckingOut} className="px-3.5 py-3 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-sm rounded-xl flex items-center gap-1.5 disabled:opacity-50"><ArrowLeft className="w-4 h-4" /> Back</button>}
        <button type="button" onClick={onAction} disabled={isCheckingOut || (step === 'checkout' && !verified)} className="flex-1 py-3 px-4 bg-[#0E8478] hover:bg-[#0a6b61] text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
          {isCheckingOut ? <><Loader2 className="w-4 h-4 animate-spin" /> Placing Orderâ€¦</> : step === 'cart' ? <>Checkout <ArrowRight className="w-4 h-4" /></> : !verified ? (isPricing ? 'Verifying pricesâ€¦' : 'Verify prices to continue') : <>Place Order <ArrowRight className="w-4 h-4" /></>}
        </button>
      </div>
      <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500"><ShieldCheck className="w-3.5 h-3.5 text-[#0a6b61]" /><span>6-hour post-payment change or cancellation window</span></div>
    </div>
  );
};
