import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, XCircle, Loader2 } from 'lucide-react';
import { getStripePromise } from '../../lib/stripe.js';

type Outcome = 'loading' | 'succeeded' | 'processing' | 'failed' | 'unknown';

const COPY: Record<Exclude<Outcome, 'loading'>, { title: string; body: string }> = {
  succeeded: {
    title: 'Payment received',
    body: 'Your order is paid and now in the 6-hour protection window. You can change or cancel it until it is dispatched.',
  },
  processing: {
    title: 'Payment processing',
    body: 'Your bank has not finished clearing this payment. We email you as soon as it confirms — no need to pay again.',
  },
  failed: {
    title: 'Payment not completed',
    body: 'Nothing was charged. Your order is saved and still awaiting payment, so you can try again from your cart.',
  },
  unknown: {
    title: 'Payment status unavailable',
    body: 'We could not read the payment status from this link. Check your orders before paying again.',
  },
};

/**
 * Where Stripe returns a customer after a method that must redirect — a bank
 * page or a 3-D Secure step (DS-16).
 *
 * This page only *reads* the payment status. Whether the order counts as paid is
 * decided by the signed webhook, never here.
 */
export const PaymentReturnPage: React.FC = () => {
  const [params] = useSearchParams();
  const [outcome, setOutcome] = useState<Outcome>('loading');

  const clientSecret = params.get('payment_intent_client_secret');

  useEffect(() => {
    const stripePromise = getStripePromise();
    if (!clientSecret || !stripePromise) {
      setOutcome('unknown');
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const stripe = await stripePromise;
        const result = await stripe?.retrievePaymentIntent(clientSecret);
        if (cancelled) return;

        const status = result?.paymentIntent?.status;
        if (status === 'succeeded') setOutcome('succeeded');
        else if (status === 'processing') setOutcome('processing');
        else if (status) setOutcome('failed');
        else setOutcome('unknown');
      } catch {
        if (!cancelled) setOutcome('unknown');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [clientSecret]);

  if (outcome === 'loading') {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center text-slate-600">
        <Loader2 className="w-8 h-8 mx-auto animate-spin text-primary-dark" />
        <p className="mt-3 text-sm">Checking your payment…</p>
      </div>
    );
  }

  const { title, body } = COPY[outcome];
  const Icon = outcome === 'succeeded' ? CheckCircle2 : outcome === 'processing' ? Clock : XCircle;
  const tone =
    outcome === 'succeeded'
      ? 'bg-primary-tint text-primary-dark border-primary/25'
      : outcome === 'processing'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-rose-50 text-rose-700 border-rose-200';

  return (
    <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4">
      <div className={`w-16 h-16 rounded-full border flex items-center justify-center mx-auto ${tone}`}>
        <Icon className="w-9 h-9" />
      </div>
      <h1 className="text-xl font-bold text-slate-900">{title}</h1>
      <p className="text-sm text-slate-600">{body}</p>
      <div className="flex gap-2 justify-center pt-2">
        <Link
          to="/user?tab=orders"
          className="px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold transition-colors"
        >
          View my orders
        </Link>
        <Link
          to="/shop"
          className="px-4 py-2.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
        >
          Continue shopping
        </Link>
      </div>
    </div>
  );
};
