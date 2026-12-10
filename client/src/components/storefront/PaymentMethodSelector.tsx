import React from 'react';
import { Lock } from 'lucide-react';
import {
  PaymentMethod,
  enabledPaymentMethods,
  enabledMethodsByCategory,
} from '../../config/paymentMethods.js';

export interface PaymentOption {
  /** The Stripe payment method type this option maps to. */
  id: string;
  label: string;
  note: string;
  /** Brand icons shown on the option. */
  icons: PaymentMethod[];
}

/**
 * Builds the choices a customer actually has.
 *
 * Visa, Mastercard and Amex are NOT separate choices: all three reach Stripe as
 * the single `card` type, so they collapse into one "card" option showing all
 * three logos. Wallets and other methods are each their own type and so each
 * get their own option.
 */
export function buildPaymentOptions(): PaymentOption[] {
  const options: PaymentOption[] = [];
  const cards = enabledMethodsByCategory('cards');

  if (cards.length > 0) {
    options.push({
      id: 'card',
      label: 'Credit or debit card',
      note: 'Enter your card details on the secure payment page.',
      icons: cards,
    });
  }

  for (const method of enabledPaymentMethods) {
    if (method.category === 'cards') continue;
    options.push({
      id: method.id,
      label: method.label,
      note:
        method.id === 'apple_pay' || method.id === 'google_pay'
          ? 'Only available on supported devices and browsers.'
          : `Pay with ${method.label}.`,
      icons: [method],
    });
  }

  return options;
}

export interface PaymentMethodSelectorProps {
  value: string | null;
  onChange: (optionId: string) => void;
  error?: string | null;
}

export const PaymentMethodSelector: React.FC<PaymentMethodSelectorProps> = ({
  value,
  onChange,
  error,
}) => {
  const options = buildPaymentOptions();

  if (options.length === 0) {
    return (
      <p className="text-sm text-slate-600">
        No payment methods are available right now. Please contact us before ordering.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {/* A native radio group: arrow-key navigation and screen reader semantics
          come for free, rather than being re-implemented on divs. */}
      <fieldset className="space-y-2">
        <legend className="text-sm font-bold text-slate-900 mb-1.5">How would you like to pay?</legend>

        {options.map((option) => {
          const checked = value === option.id;
          return (
            <label
              key={option.id}
              className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                checked
                  ? 'border-primary bg-primary-tint'
                  : 'border-slate-200 bg-white hover:border-primary'
              }`}
            >
              <input
                type="radio"
                name="payment-method"
                value={option.id}
                checked={checked}
                onChange={() => onChange(option.id)}
                className="mt-0.5 w-4 h-4 shrink-0 accent-primary"
              />
              <span className="flex-1 min-w-0">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-sm font-semibold text-slate-900">{option.label}</span>
                  <span className="flex items-center gap-1">
                    {option.icons.map((icon) => (
                      <img
                        key={icon.id}
                        src={icon.icon}
                        alt={icon.label}
                        loading="lazy"
                        className="h-5 w-auto bg-white border border-line rounded-[4px] px-1 py-0.5"
                      />
                    ))}
                  </span>
                </span>
                <span className="block text-xs text-slate-500 mt-0.5">{option.note}</span>
              </span>
            </label>
          );
        })}
      </fieldset>

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      )}

      <p className="flex items-start gap-1.5 text-xs text-slate-500">
        <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          No card details are entered on this site. You are taken to the payment provider&apos;s
          secure page to pay, and your order is only confirmed once payment succeeds.
        </span>
      </p>

      {import.meta.env.DEV && (
        <p className="rounded-lg border border-dashed border-amber-400 bg-amber-50 p-2.5 text-[11px] leading-relaxed text-amber-900">
          <strong>Dev-only.</strong> This choice is kept in the browser and is not sent to the
          server yet. Wiring it to a real payment session is part of DS-17.
        </p>
      )}
    </div>
  );
};
