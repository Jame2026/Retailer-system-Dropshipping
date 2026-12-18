import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Mail, MapPin } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency.js';

export interface CartConfirmedViewProps {
  orderNumber: string;
  orderSummary?: { email: string; city: string; total: number } | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  /** Stripe's own word on the payment: 'succeeded', 'processing', or null when unpaid. */
  paymentStatus?: string | null;
  onTrackOrder: () => void;
  onAdminOrders: () => void;
  onContinue: () => void;
}

export const CartConfirmedView: React.FC<CartConfirmedViewProps> = ({
  orderNumber,
  orderSummary,
  isAuthenticated,
  isAdmin,
  paymentStatus = null,
  onTrackOrder,
  onAdminOrders,
  onContinue,
}) => {
  return (
    <div className="py-8 text-center space-y-4">
      <div className="w-16 h-16 rounded-full bg-primary-tint text-primary-dark flex items-center justify-center mx-auto border border-primary/25">
        <CheckCircle2 className="w-9 h-9" />
      </div>
      <div>
        <h4 className="text-lg font-bold text-slate-900">
          {paymentStatus === 'succeeded' ? 'Payment received!' : 'Thank you for your order!'}
        </h4>
        <p className="text-xs text-slate-600 mt-1">
          {paymentStatus === 'succeeded' ? (
            <>
              Order <span className="font-mono font-bold text-primary-dark">{orderNumber}</span> is{' '}
              <strong>paid</strong> and now in the <strong>6-hour protection window</strong> — change or
              cancel it any time before dispatch.
            </>
          ) : paymentStatus === 'processing' ? (
            <>
              Order <span className="font-mono font-bold text-primary-dark">{orderNumber}</span> is saved and
              your payment is <strong>still clearing</strong>. We email you the moment it confirms.
            </>
          ) : (
            <>
              Order <span className="font-mono font-bold text-primary-dark">{orderNumber}</span> is saved and{' '}
              <strong>awaiting payment</strong>. Once it is paid it enters the{' '}
              <strong>6-hour protection window</strong> before dispatch.
            </>
          )}
        </p>
      </div>

      {orderSummary && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left text-xs text-slate-600 space-y-1.5">
          <div className="flex items-center justify-between font-semibold text-slate-900">
            <span>{paymentStatus === 'succeeded' ? 'Amount Paid' : 'Amount Due'}</span>
            <span className="font-mono text-primary-dark">{formatCurrency(orderSummary.total)}</span>
          </div>
          {orderSummary.email && (
            <p className="flex items-center gap-1.5 truncate">
              <Mail className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              <span className="truncate">{orderSummary.email}</span>
            </p>
          )}
          {orderSummary.city && (
            <p className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              <span>Shipping to {orderSummary.city}</span>
            </p>
          )}
        </div>
      )}

      <div className="pt-2 flex flex-col gap-2">
        {isAuthenticated ? (
          <button
            type="button"
            onClick={onTrackOrder}
            className="w-full py-2.5 bg-primary hover:bg-primary-hover text-on-primary font-semibold text-xs rounded-lg shadow-sm transition-colors"
          >
            Track My Order →
          </button>
        ) : (
          <div className="space-y-2">
            <Link
              to="/account/login"
              state={{ from: '/user?tab=orders' }}
              onClick={onContinue}
              className="block w-full py-2.5 bg-primary hover:bg-primary-hover text-on-primary font-semibold text-xs rounded-lg shadow-sm transition-colors"
            >
              Sign In to Track Order →
            </Link>
            <p className="text-xs text-slate-500">
              Sign in with your checkout email anytime to manage your order.
            </p>
          </div>
        )}
        {isAdmin && (
          <button
            type="button"
            onClick={onAdminOrders}
            className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-lg transition-colors"
          >
            Open in Admin Orders
          </button>
        )}
        <button
          type="button"
          onClick={onContinue}
          className="w-full py-2.5 rounded-lg border border-slate-200 hover:border-primary text-xs font-semibold text-slate-700 hover:text-primary-dark transition-colors"
        >
          Continue Shopping
        </button>
      </div>
    </div>
  );
};
