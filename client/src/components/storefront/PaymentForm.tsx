import React, { useState } from 'react';
import { PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { Loader2, ShieldCheck } from 'lucide-react';

export interface PaymentFormProps {
  /** The footer's Pay button submits this form by id. */
  formId: string;
  /** Where Stripe sends the customer back for methods that must redirect. */
  returnUrl: string;
  onBusyChange: (busy: boolean) => void;
  onError: (message: string) => void;
  /** Stripe accepted the payment. `status` is 'succeeded' or 'processing'. */
  onConfirmed: (reference: string, status: string) => void;
}

/**
 * The card form itself (DS-15).
 *
 * Every field here is rendered by Stripe inside its own iframe, so card numbers
 * reach Stripe directly and never pass through our server. `redirect:
 * 'if_required'` keeps the customer in the drawer unless the method genuinely
 * needs a bank page or a 3-D Secure step.
 *
 * A success here is only what the browser was told. The order is marked paid by
 * the signed webhook (DS-17), never from this component.
 */
export const PaymentForm: React.FC<PaymentFormProps> = ({
  formId,
  returnUrl,
  onBusyChange,
  onError,
  onConfirmed,
}) => {
  const stripe = useStripe();
  const elements = useElements();
  const [isReady, setIsReady] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!stripe || !elements) return;

    onError('');
    onBusyChange(true);
    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: returnUrl },
        redirect: 'if_required',
      });

      if (error) {
        onError(error.message || 'Your payment could not be completed. Please try again.');
        return;
      }
      if (!paymentIntent) {
        onError('The payment status could not be read. Please check your email before retrying.');
        return;
      }
      onConfirmed(paymentIntent.id, paymentIntent.status);
    } catch {
      onError('We could not reach the payment provider. Please try again.');
    } finally {
      onBusyChange(false);
    }
  };

  return (
    <form id={formId} onSubmit={handleSubmit} className="space-y-3">
      {!isReady && (
        <div className="flex items-center gap-2 text-xs text-slate-500 py-6 justify-center">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading secure payment fields…
        </div>
      )}

      <PaymentElement options={{ layout: 'tabs' }} onReady={() => setIsReady(true)} />

      {isReady && (
        <p className="flex items-start gap-1.5 text-[11px] leading-snug text-slate-500">
          <ShieldCheck className="w-3.5 h-3.5 mt-px shrink-0 text-primary-dark" aria-hidden="true" />
          <span>Your card details go straight to Stripe. This store never sees or stores them.</span>
        </p>
      )}
    </form>
  );
};
