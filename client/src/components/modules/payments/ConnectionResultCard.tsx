import React from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import type { ConnectionResult } from '../../../types/payments.types.js';

export interface ConnectionResultCardProps {
  result: ConnectionResult | null;
}

/** Outcome of "Test connection" (DS-37). */
export const ConnectionResultCard: React.FC<ConnectionResultCardProps> = ({ result }) => {
  if (!result) return null;

  if (!result.ok) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-start gap-2.5">
        <XCircle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" aria-hidden="true" />
        <div className="text-xs text-rose-900">
          <p className="font-bold">Stripe did not accept the saved key.</p>
          <p className="mt-0.5 font-mono break-words">{result.error}</p>
        </div>
      </div>
    );
  }

  // Stripe's own livemode flag is the authority; a mismatch means the saved key
  // does not belong to the mode this store thinks it is in.
  const mismatch = result.livemode !== null && result.livemode !== (result.mode === 'live');

  return (
    <div
      className={`rounded-xl border px-4 py-3 flex items-start gap-2.5 ${
        mismatch ? 'border-amber-300 bg-amber-50' : 'border-primary/25 bg-primary-tint'
      }`}
    >
      <CheckCircle2 className={`w-4 h-4 mt-0.5 shrink-0 ${mismatch ? 'text-amber-600' : 'text-primary-dark'}`} aria-hidden="true" />
      <div className={`text-xs ${mismatch ? 'text-amber-900' : 'text-primary-dark'}`}>
        <p className="font-bold">Connected to Stripe account {result.accountId}</p>
        <p className="mt-0.5">
          Stripe reports <span className="font-bold">{result.livemode ? 'live' : 'test'}</span> mode;
          this store is set to <span className="font-bold">{result.mode}</span>.
          {mismatch ? ' These do not match — check which key you saved.' : ''}
        </p>
      </div>
    </div>
  );
};
