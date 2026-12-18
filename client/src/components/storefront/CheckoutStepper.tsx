import React from 'react';
import { Check } from 'lucide-react';

export interface CheckoutStepperProps {
  step: 'cart' | 'checkout' | 'payment';
  confirmed?: boolean;
}

const STEPS: Array<{ id: 'cart' | 'checkout' | 'payment'; label: string }> = [
  { id: 'cart', label: 'Cart' },
  { id: 'checkout', label: 'Shipping' },
  { id: 'payment', label: 'Payment' },
];

export const CheckoutStepper: React.FC<CheckoutStepperProps> = ({ step, confirmed = false }) => {
  const activeIdx = confirmed ? 3 : STEPS.findIndex((s) => s.id === step);

  return (
    <nav aria-label="Checkout progress" className="px-5 py-2.5 bg-white border-b border-slate-200 space-y-2">
      <ol className="grid grid-cols-3 gap-2">
        {STEPS.map((item, idx) => {
          const isDone = confirmed || idx < activeIdx;
          const isCurrent = !confirmed && idx === activeIdx;
          return (
            <li
              key={item.id}
              aria-current={isCurrent ? 'step' : undefined}
              className="flex items-center gap-1.5 min-w-0"
            >
              <span
                className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 transition-colors ${
                  isDone
                    ? 'bg-primary text-on-primary'
                    : isCurrent
                      ? 'bg-primary-tint text-primary-dark border border-primary'
                      : 'bg-slate-100 text-slate-500'
                }`}
              >
                {isDone ? <Check className="w-3 h-3 stroke-[2.5]" aria-hidden="true" /> : idx + 1}
              </span>
              <span
                className={`text-xs truncate ${
                  isCurrent ? 'font-bold text-slate-900' : isDone ? 'font-semibold text-primary-dark' : 'text-slate-500'
                }`}
              >
                {item.label}
              </span>
            </li>
          );
        })}
      </ol>
      <progress
        className="checkout-progress block w-full h-1"
        max={3}
        value={confirmed ? 3 : activeIdx + 1}
        aria-label="Checkout step progress"
      />
    </nav>
  );
};
