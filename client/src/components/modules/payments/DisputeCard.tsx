import React from 'react';
import { Card } from '../../common/Card.js';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import { formatDate } from '../../../utils/formatDate.js';

export interface DisputeCardProps {
  status: string | null;
  reason: string | null;
  openedAt: string | null;
  paymentIntentId: string | null;
}

/**
 * A chargeback on this order (DS-20).
 *
 * Evidence is submitted in the Stripe dashboard, not here — this card exists so
 * a dispute is noticed, with the reason and the deadline clock already running.
 */
export const DisputeCard: React.FC<DisputeCardProps> = ({ status, reason, openedAt, paymentIntentId }) => {
  if (!status) return null;

  const closed = status === 'won' || status === 'lost' || status === 'warning_closed';

  return (
    <Card className={`space-y-3 ${closed ? '' : 'border-rose-300'}`}>
      <div className="flex items-center gap-2">
        <AlertTriangle className={`w-4 h-4 ${closed ? 'text-slate-500' : 'text-rose-600'}`} aria-hidden="true" />
        <h3 className="text-sm font-bold text-slate-900">
          Dispute {closed ? `closed — ${status}` : `open — ${status}`}
        </h3>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
        <dt className="text-slate-500">Reason</dt>
        <dd className="text-slate-800 font-medium">{reason ?? '—'}</dd>
        <dt className="text-slate-500">Opened</dt>
        <dd className="text-slate-800 font-medium">{formatDate(openedAt)}</dd>
      </dl>

      {!closed && (
        <p className="text-[11px] text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
          Respond in the Stripe dashboard before the deadline, or the dispute is lost by default.
        </p>
      )}

      {paymentIntentId && (
        <a
          href={`https://dashboard.stripe.com/payments/${paymentIntentId}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-dark hover:underline"
        >
          Open in Stripe <ExternalLink className="w-3 h-3" aria-hidden="true" />
        </a>
      )}
    </Card>
  );
};
