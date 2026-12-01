import React from 'react';
import { CheckCircle2 } from 'lucide-react';

export interface CartConfirmedViewProps {
  orderNumber: string;
  isAdmin: boolean;
  onTrackOrder: () => void;
  onAdminOrders: () => void;
  onContinue: () => void;
}

export const CartConfirmedView: React.FC<CartConfirmedViewProps> = ({
  orderNumber,
  isAdmin,
  onTrackOrder,
  onAdminOrders,
  onContinue,
}) => {
  return (
    <div className="py-10 text-center space-y-4">
      <div className="w-16 h-16 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center mx-auto border border-teal-200">
        <CheckCircle2 className="w-10 h-10" />
      </div>
      <div>
        <h4 className="text-lg font-bold text-slate-900">Thank you for your order!</h4>
        <p className="text-xs text-slate-600 mt-1">
          Order <span className="font-mono font-bold text-teal-700">{orderNumber}</span> is in the <strong>6-hour protection window</strong> before dispatch.
        </p>
      </div>
      <div className="pt-4 flex flex-col gap-2">
        <button
          type="button"
          onClick={onTrackOrder}
          className="w-full py-3 bg-teal-600 hover:bg-teal-500 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-md"
        >
          Track My Order →
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={onAdminOrders}
            className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl"
          >
            Open in Admin Orders
          </button>
        )}
        <button type="button" onClick={onContinue} className="text-xs text-slate-500 hover:text-slate-900 py-2">
          Continue Shopping
        </button>
      </div>
    </div>
  );
};
