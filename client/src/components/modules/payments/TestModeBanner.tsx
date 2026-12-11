import React from 'react';
import { AlertTriangle, FlaskConical, PowerOff } from 'lucide-react';
import type { PaymentSettings } from '../../../types/payments.types.js';

export interface TestModeBannerProps {
  settings: PaymentSettings | null;
}

/**
 * The standing answer to "is this store taking real money?" (DS-37).
 * Shown on every payments screen, because the cost of being wrong about it is
 * either a real card charged in a test, or a lost sale in live.
 */
export const TestModeBanner: React.FC<TestModeBannerProps> = ({ settings }) => {
  if (!settings) return null;

  if (!settings.enabled || !settings.secretKey.isSet) {
    return (
      <div className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 flex items-start gap-2.5">
        <PowerOff className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" aria-hidden="true" />
        <div className="text-xs text-slate-700">
          <p className="font-bold">Payments are switched off.</p>
          <p className="mt-0.5">
            Customers cannot pay right now — checkout stops with a notice before the card form.
          </p>
        </div>
      </div>
    );
  }

  if (settings.mode === 'test') {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 flex items-start gap-2.5">
        <FlaskConical className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" aria-hidden="true" />
        <div className="text-xs text-amber-900">
          <p className="font-bold">TEST mode — no real money moves.</p>
          <p className="mt-0.5">
            Only Stripe test cards work. Switch to live mode when you are ready to take real orders.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 flex items-start gap-2.5">
      <AlertTriangle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" aria-hidden="true" />
      <div className="text-xs text-rose-900">
        <p className="font-bold">LIVE mode — real cards are being charged.</p>
        <p className="mt-0.5">Refunds issued here move real money back to the customer.</p>
      </div>
    </div>
  );
};
