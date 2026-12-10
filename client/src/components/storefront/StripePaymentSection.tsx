import React, { useMemo } from 'react';
import { Elements } from '@stripe/react-stripe-js';
import type { StripeElementsOptions } from '@stripe/stripe-js';
import { AlertCircle, Loader2 } from 'lucide-react';
import { getStripePromise, isStripeConfigured, stripeAppearance } from '../../lib/stripe.js';
import { PaymentForm, type PaymentFormProps } from './PaymentForm.js';

export interface StripePaymentSectionProps extends Omit<PaymentFormProps, 'formId' | 'returnUrl'> {
  /** From the server; null while the order and intent are still being created. */
  clientSecret: string | null;
  isPreparing: boolean;
  /** The method chosen in the selector, shown first in the Payment Element. */
  preferredMethod: string | null;
  formId: string;
}

/**
 * Wraps the Stripe form in the <Elements> provider (DS-15).
 *
 * `clientSecret` is what ties the form to one PaymentIntent, so the provider is
 * only mounted once the server has issued one. The chosen payment method is
 * passed through as the preferred order, which is why picking "Apple Pay" in the
 * selector opens on Apple Pay rather than on card.
 */
export const StripePaymentSection: React.FC<StripePaymentSectionProps> = ({
  clientSecret,
  isPreparing,
  preferredMethod,
  formId,
  onBusyChange,
  onError,
  onConfirmed,
}) => {
  const stripePromise = getStripePromise();

  const options = useMemo<StripeElementsOptions | null>(() => {
    if (!clientSecret) return null;
    return {
      clientSecret,
      appearance: stripeAppearance,
      paymentMethodOrder: preferredMethod ? [preferredMethod] : undefined,
    };
  }, [clientSecret, preferredMethod]);

  if (!isStripeConfigured || !stripePromise) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 flex items-start gap-2">
        <AlertCircle className="w-4 h-4 text-amber-600 mt-px shrink-0" aria-hidden="true" />
        <div className="text-xs text-amber-800">
          <p className="font-semibold">Card payments are not switched on yet.</p>
          <p className="mt-0.5">
            Set <code className="font-mono">VITE_STRIPE_PUBLISHABLE_KEY</code> in{' '}
            <code className="font-mono">client/.env</code> to take payments.
          </p>
        </div>
      </div>
    );
  }

  if (isPreparing || !options) {
    return (
      <div className="flex items-center gap-2 text-xs text-slate-500 py-8 justify-center">
        <Loader2 className="w-4 h-4 animate-spin" /> Preparing your payment…
      </div>
    );
  }

  return (
    // Remounting on a new secret is deliberate: Elements cannot be re-pointed
    // at a different PaymentIntent once mounted.
    <Elements key={clientSecret} stripe={stripePromise} options={options}>
      <PaymentForm
        formId={formId}
        returnUrl={`${window.location.origin}/checkout/return`}
        onBusyChange={onBusyChange}
        onError={onError}
        onConfirmed={onConfirmed}
      />
    </Elements>
  );
};
