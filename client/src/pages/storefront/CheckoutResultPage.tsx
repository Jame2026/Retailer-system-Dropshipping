import React, { useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, CircleAlert } from 'lucide-react';
import { useCart } from '../../context/CartContext.js';

export const CheckoutResultPage: React.FC<{ success: boolean }> = ({ success }) => {
  const { clearCart } = useCart();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const sessionId = params.get('session_id');
  useEffect(() => { if (success && sessionId) { clearCart(); localStorage.removeItem('voisen_pending_payment_order'); } }, [success, sessionId, clearCart]);
  return (
    <main className="min-h-[65vh] bg-slate-50 px-4 py-16 flex items-center justify-center">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        {success ? <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" /> : <CircleAlert className="mx-auto h-12 w-12 text-amber-600" />}
        <h1 className="mt-4 text-2xl font-bold text-slate-900">{success ? 'Payment submitted' : 'Payment not completed'}</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">{success
          ? 'Stripe returned you to the store. We are confirming the payment with our secure payment notification before releasing your order for processing.'
          : 'Your order has not been marked as paid. Your cart is still available so you can return and try checkout again.'}</p>
        {success && !sessionId && <p className="mt-3 text-xs text-amber-700">Payment reference missing. Please contact support before placing another order.</p>}
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <button type="button" onClick={() => navigate('/shop')} className="rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-on-primary hover:bg-primary-hover">{success ? 'Continue shopping' : 'Return to shop'}</button>
          <Link to="/contact" className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Contact support</Link>
        </div>
      </section>
    </main>
  );
};
