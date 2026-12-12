import React from 'react';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';

export type PaymentProcessStage =
  | 'idle'
  | 'creating_order'
  | 'authorizing'
  | 'confirming'
  | 'processing_stripe';

export interface PaymentProgressPanelProps {
  stage: PaymentProcessStage;
  mode: 'stripe' | 'demo';
  amountLabel: string;
}

const STAGE_COPY: Record<Exclude<PaymentProcessStage, 'idle'>, { title: string; detail: string; stepIndex: number }> = {
  creating_order: {
    title: 'Preparing your order',
    detail: 'Verifying catalog pricing and validating your shipping address...',
    stepIndex: 0,
  },
  authorizing: {
    title: 'Authorizing payment',
    detail: 'Processing card authorization in test payment mode...',
    stepIndex: 1,
  },
  processing_stripe: {
    title: 'Confirming payment with Stripe',
    detail: 'Submitting encrypted card details directly to Stripe...',
    stepIndex: 1,
  },
  confirming: {
    title: 'Finalizing order',
    detail: 'Recording payment and starting your 6-hour change/cancel window...',
    stepIndex: 2,
  },
};

export const PaymentProgressPanel: React.FC<PaymentProgressPanelProps> = ({ stage, mode, amountLabel }) => {
  if (stage === 'idle') return null;

  const info = STAGE_COPY[stage];
  const steps = [
    'Locking verified order & address',
    mode === 'stripe' ? `Authorizing ${amountLabel} via Stripe` : `Authorizing ${amountLabel} test payment`,
    'Activating 6-hour protection window',
  ];

  return (
    <section
      role="status"
      aria-live="polite"
      className="rounded-xl border border-primary/30 bg-primary-tint p-4 space-y-3 shadow-xs animate-fade-in"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-white border border-primary/20 flex items-center justify-center shrink-0">
            <Loader2 className="w-4 h-4 animate-spin text-primary-dark" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">{info.title}</p>
            <p className="text-xs text-slate-600">{info.detail}</p>
          </div>
        </div>
        <span className="text-xs font-mono font-bold text-primary-dark shrink-0">{amountLabel}</span>
      </div>

      <progress className="checkout-progress block w-full h-1.5" aria-label="Payment processing progress" />

      <ol className="space-y-1.5 pt-0.5">
        {steps.map((label, idx) => {
          const done = idx < info.stepIndex;
          const active = idx === info.stepIndex;
          return (
            <li key={label} className="flex items-center gap-2 text-xs">
              {done ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-primary-dark shrink-0" aria-hidden="true" />
              ) : active ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary-dark shrink-0" aria-hidden="true" />
              ) : (
                <span className="w-3.5 h-3.5 rounded-full border border-slate-300 bg-white shrink-0" aria-hidden="true" />
              )}
              <span className={active ? 'font-semibold text-slate-900' : done ? 'text-primary-dark font-medium' : 'text-slate-500'}>
                {label}
              </span>
            </li>
          );
        })}
      </ol>

      <p className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-1 border-t border-primary/15">
        <ShieldCheck className="w-3.5 h-3.5 text-primary-dark shrink-0" aria-hidden="true" />
        <span>Please keep this drawer open while we complete your payment.</span>
      </p>
    </section>
  );
};
