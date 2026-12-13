import React from 'react';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { FREE_SHIPPING_THRESHOLD } from '../../utils/storeOrders.js';
import { ArrowRight, ArrowLeft, Loader2, ShieldCheck } from 'lucide-react';

export interface CartFooterProps {
  subtotal: number; shippingFee: number; isCheckingOut: boolean;
  step: 'cart' | 'checkout'; onAction?: () => void; onBack?: () => void;
  actionDisabled?: boolean; isPriceVerified?: boolean; isPricing?: boolean;
  freeShippingThreshold?: number;
}

export const CartFooter: React.FC<CartFooterProps> = ({
  subtotal, shippingFee, isCheckingOut, step, onAction, onBack,
  actionDisabled, isPriceVerified = false, isPricing = false,
  freeShippingThreshold = FREE_SHIPPING_THRESHOLD,
}) => {
  const total = subtotal + shippingFee;
  return (
    <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3">
      <div className="space-y-1.5 text-xs text-slate-600">
        <div className="flex justify-between"><span>{isPriceVerified ? 'Subtotal' : 'Estimated subtotal'}</span><span className="font-semibold text-slate-900">{formatCurrency(subtotal)}</span></div>
        <div className="flex justify-between">
          <span>{isPriceVerified ? 'Shipping' : 'Estimated shipping'} {subtotal >= freeShippingThreshold && <span className="text-primary-dark font-semibold">(Free ${freeShippingThreshold}+)</span>}</span>
          <span className={`font-semibold ${shippingFee === 0 ? 'text-primary-dark' : 'text-slate-900'}`}>{shippingFee === 0 ? 'FREE' : formatCurrency(shippingFee)}</span>
        </div>
        <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200"><span>{isPriceVerified ? 'Total' : 'Estimated total'}</span><span>{formatCurrency(total)}</span></div>
        {isPricing && <p role="status" className="text-center text-xs text-slate-500">Checking current catalog prices...</p>}
      </div>
      <div className="flex gap-2">
        {step !== 'cart' && onBack && <button type="button" onClick={onBack} disabled={isCheckingOut} className="px-3 py-2.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium text-xs rounded-lg transition-colors flex items-center gap-1 disabled:opacity-50"><ArrowLeft className="w-3.5 h-3.5" /> Back</button>}
        <button type="button" onClick={onAction} disabled={isCheckingOut || actionDisabled} className="flex-1 py-3 px-4 bg-primary hover:bg-primary-dark text-white font-bold text-sm rounded-full shadow-md transition-colors flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-60">
          {isCheckingOut ? <><Loader2 className="w-4 h-4 animate-spin" /> Creating order...</> : step === 'cart' ? <><span>Checkout</span><ArrowRight className="w-4 h-4" /></> : import.meta.env.DEV ? <><span>Continue to demo payment</span><ArrowRight className="w-4 h-4" /></> : <span>Payments unavailable</span>}
        </button>
      </div>
      <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500"><ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />{import.meta.env.DEV ? 'Demo checkout only - no card details or real charges.' : 'Online payments are not enabled yet.'}</p>
    </div>
  );
};
