import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ReceiptText } from 'lucide-react';
import { PageContainer } from '../components/layout/PageContainer.js';
import { Card } from '../components/common/Card.js';
import { Button } from '../components/common/Button.js';
import { ErrorState } from '../components/common/ErrorState.js';
import { useNotification } from '../context/NotificationContext.js';
import { usePaymentDetail } from '../hooks/usePaymentDetail.js';
import { PaymentSummaryCard } from '../components/modules/payments/PaymentSummaryCard.js';
import { RefundForm } from '../components/modules/payments/RefundForm.js';
import { DisputeCard } from '../components/modules/payments/DisputeCard.js';
import { StatusTimeline } from '../components/modules/payments/StatusTimeline.js';
import { formatCents } from '../utils/formatCurrency.js';

/** Admin → Payments → one payment (DS-37). */
export const PaymentDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useNotification();
  const { detail, loading, refunding, error, reload, refund } = usePaymentDetail(id);

  const onRefund = async (body: { amountCents?: number; full?: boolean }) => {
    const result = await refund(body);
    if (result) {
      showToast('success', 'Refund sent', 'Stripe is processing it; the order updates when it confirms.');
    }
  };

  return (
    <PageContainer
      title={detail ? `Payment ${detail.order.orderNumber}` : 'Payment'}
      subtitle="Payment status, refunds, disputes, and history."
      action={
        <Link to="/admin/payments">
          <Button variant="outline" size="sm"><ArrowLeft className="w-3.5 h-3.5" /> All payments</Button>
        </Link>
      }
    >
      <div className="space-y-6">
        {error && <ErrorState variant="banner" title="Could not load this payment" message={error} onRetry={reload} />}

        {loading && !detail ? (
          <p className="text-sm text-slate-500">Loading payment…</p>
        ) : detail ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-6">
              <PaymentSummaryCard detail={detail} />

              <Card className="space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                  <ReceiptText className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-slate-900">Items</h3>
                </div>
                <ul className="space-y-2">
                  {detail.order.items.map((item) => (
                    <li key={item.storeSku} className="flex items-start justify-between gap-3 text-xs">
                      <div>
                        <p className="font-semibold text-slate-800">{item.title}</p>
                        <p className="text-slate-500 font-mono text-[11px]">{item.storeSku} × {item.quantity}</p>
                      </div>
                      <span className="tabular-nums text-slate-700">
                        {formatCents(item.unitPriceCents * item.quantity, detail.order.currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card className="space-y-4">
                <h3 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">History</h3>
                <StatusTimeline entries={detail.timeline} />
              </Card>
            </div>

            <div className="space-y-6">
              <DisputeCard
                status={detail.order.disputeStatus}
                reason={detail.order.disputeReason}
                openedAt={detail.order.disputedAt}
                paymentIntentId={detail.refundable.paymentIntentId}
              />
              <RefundForm refundable={detail.refundable} busy={refunding} onRefund={onRefund} />
            </div>
          </div>
        ) : null}
      </div>
    </PageContainer>
  );
};

export default PaymentDetailPage;
