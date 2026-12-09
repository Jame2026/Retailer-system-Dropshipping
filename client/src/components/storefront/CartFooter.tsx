import React from 'react';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { FREE_SHIPPING_THRESHOLD } from '../../utils/storeOrders.js';
import { ShieldCheck, ArrowRight, ArrowLeft, Loader2 } from 'lucide-react';

export interface CartFooterProps {
  subtotal: number;
  shippingFee: number;
  isCheckingOut: boolean;
  step: 'cart' | 'checkout';
  onAction: () => void;
  onBack?: () => void;
}

export const CartFooter: React.FC<CartFooterProps> = ({
  subtotal, shippingFee, isCheckingOut, step, onAction, onBack,
}) => {
  const total = subtotal + shippingFee;
  return (
    <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3">
      <div className="space-y-1.5 text-xs text-slate-600">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span className="font-semibold text-slate-900">{formatCurrency(subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span>Shipping {subtotal >= FREE_SHIPPING_THRESHOLD && <span className="text-[#0E8478] font-semibold">(Free ${FREE_SHIPPING_THRESHOLD}+)</span>}</span>
          <span className={`font-semibold ${shippingFee === 0 ? 'text-[#0E8478]' : 'text-slate-900'}`}>
            {shippingFee === 0 ? 'FREE' : formatCurrency(shippingFee)}
          </span>
        </div>
        <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
          <span>Total</span>
          <span>{formatCurrency(total)}</span>
        </div>
      </div>

      <div className="flex gap-2">
        {step === 'checkout' && onBack && (
          <button type="button" onClick={onBack} disabled={isCheckingOut}
            className="px-3 py-2.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium text-xs rounded-lg transition-colors flex items-center gap-1 disabled:opacity-50">
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>
        )}
        <button type="button" onClick={onAction} disabled={isCheckingOut}
          className="flex-1 py-2.5 px-4 bg-[#0E8478] hover:bg-[#0a6b61] text-white font-semibold text-sm rounded-lg transition-colors flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-60">
          {isCheckingOut
            ? <><Loader2 className="w-4 h-4 animate-spin" /> Placing Order...</>
            : step === 'cart'
            ? <><span>Checkout</span><ArrowRight className="w-4 h-4" /></>
            : <><span>Place Order</span><ArrowRight className="w-4 h-4" /></>}
        </button>
      </div>

      <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-400">
        <ShieldCheck className="w-3.5 h-3.5 text-[#0E8478]" />
        <span>6-Hour Change or Cancel Protection</span>
      </div>
    </div>
  );
};
