import React from 'react';
import { Card } from '../../common/Card.js';
import { Badge } from '../../common/Badge.js';
import { ExternalLink } from 'lucide-react';
import { formatCents } from '../../../utils/formatCurrency.js';
import { formatDate } from '../../../utils/formatDate.js';
import type { PaymentDetail } from '../../../types/payments.types.js';

export interface PaymentSummaryCardProps {
  detail: PaymentDetail;
}

/** Amounts and Stripe state for one payment (DS-37). */
export const PaymentSummaryCard: React.FC<PaymentSummaryCardProps> = ({ detail }) => {
  const { order, refundable, stripe, stripeError } = detail;
  const currency = order.currency;

  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-3 pb-2 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{order.orderNumber}</h3>
          <p className="text-[11px] text-slate-500">{order.customerEmail}</p>
        </div>
        <Badge status={order.status} />
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
        <dt className="text-slate-500">Items</dt>
        <dd className="text-right tabular-nums text-slate-800">{formatCents(order.subtotalCents, currency)}</dd>
        <dt className="text-slate-500">Shipping</dt>
        <dd className="text-right tabular-nums text-slate-800">{formatCents(order.shippingCents, currency)}</dd>
        <dt className="text-slate-700 font-semibold">Order total</dt>
        <dd className="text-right tabular-nums font-bold text-slate-900">{formatCents(order.totalCents, currency)}</dd>
        <dt className="text-slate-500">Captured</dt>
        <dd className="text-right tabular-nums text-slate-800">{formatCents(refundable.paidCents, currency)}</dd>
        <dt className="text-slate-500">Refunded</dt>
        <dd className="text-right tabular-nums text-slate-800">{formatCents(refundable.refundedCents, currency)}</dd>
        <dt className="text-slate-500">Payment status</dt>
        <dd className="text-right font-semibold text-slate-800">{order.financialStatus}</dd>
        <dt className="text-slate-500">Paid at</dt>
        <dd className="text-right text-slate-800">{formatDate(order.paidAt)}</dd>
      </dl>

      {stripeError && (
        <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          Stripe could not be reached for the live detail, so the figures above are the stored ones.
          <span className="block mt-0.5 font-mono">{stripeError}</span>
        </p>
      )}

      {stripe && (
        <div className="pt-2 border-t border-slate-100 space-y-1.5">
          <p className="text-[11px] text-slate-500">
            Stripe status <span className="font-semibold text-slate-800">{stripe.stripeStatus}</span> ·{' '}
            {stripe.paymentMethod.join(', ')}
          </p>
          <a
            href={`https://dashboard.stripe.com/payments/${stripe.paymentIntentId}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-mono text-primary-dark hover:underline"
          >
            {stripe.paymentIntentId} <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
          {stripe.refunds.length > 0 && (
            <ul className="pt-1 space-y-1">
              {stripe.refunds.map((r) => (
                <li key={r.id} className="text-[11px] text-slate-600 flex justify-between gap-2">
                  <span className="font-mono truncate">{r.id}</span>
                  <span className="tabular-nums">{formatCents(r.amountCents, currency)} · {r.status}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
};
