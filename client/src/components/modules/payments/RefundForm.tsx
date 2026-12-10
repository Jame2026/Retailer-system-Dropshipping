import React, { useState } from 'react';
import { Card } from '../../common/Card.js';
import { Button } from '../../common/Button.js';
import { ConfirmDialog } from '../../common/ConfirmDialog.js';
import { Undo2 } from 'lucide-react';
import { formatCents, parseCents } from '../../../utils/formatCurrency.js';
import type { RefundableView } from '../../../types/payments.types.js';

export interface RefundFormProps {
  refundable: RefundableView;
  busy: boolean;
  onRefund: (body: { amountCents?: number; full?: boolean }) => Promise<void>;
}

/**
 * Full or partial refund, behind a confirm step (DS-19).
 *
 * The amount is typed in currency but sent as integer cents, and the server
 * re-checks it against what Stripe captured — this form's maximum is a
 * convenience, not the control.
 */
export const RefundForm: React.FC<RefundFormProps> = ({ refundable, busy, onRefund }) => {
  const [amount, setAmount] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const typedCents = parseCents(amount);
  const isFull = typedCents === null;
  const cents = typedCents ?? refundable.refundableCents;
  const tooMuch = typedCents !== null && typedCents > refundable.refundableCents;
  const nothingLeft = refundable.refundableCents <= 0;

  const submit = async () => {
    setConfirming(false);
    setError(null);
    try {
      await onRefund(isFull ? { full: true } : { amountCents: cents });
      setAmount('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <Card className="space-y-4">
      <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
        <div className="p-1.5 rounded-lg bg-violet-50"><Undo2 className="w-4 h-4 text-violet-600" /></div>
        <div>
          <h3 className="text-sm font-bold text-slate-900">Refund</h3>
          <p className="text-[11px] text-slate-500">
            {formatCents(refundable.refundableCents, refundable.currency)} still refundable
          </p>
        </div>
      </div>

      {nothingLeft ? (
        <p className="text-xs text-slate-500">
          Nothing left to refund — {formatCents(refundable.refundedCents, refundable.currency)} of{' '}
          {formatCents(refundable.paidCents, refundable.currency)} has already been returned.
        </p>
      ) : (
        <>
          <div className="space-y-1.5">
            <label htmlFor="refund-amount" className="block text-xs font-semibold text-slate-700">
              Amount <span className="font-normal text-slate-400">(blank refunds everything left)</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">$</span>
              <input
                id="refund-amount"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={(refundable.refundableCents / 100).toFixed(2)}
                className="w-full pl-7 pr-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-primary"
              />
            </div>
            {tooMuch && (
              <p className="text-[11px] text-rose-600">
                That is more than the {formatCents(refundable.refundableCents, refundable.currency)} still refundable.
              </p>
            )}
          </div>

          {error && <p className="text-[11px] text-rose-600">{error}</p>}

          <p className="text-[11px] text-slate-500">
            The order moves to refunded only once Stripe confirms it, which is usually a second or two.
          </p>

          <div className="flex justify-end">
            <Button variant="danger" size="sm" disabled={tooMuch || busy} isLoading={busy} onClick={() => setConfirming(true)}>
              Refund {formatCents(cents, refundable.currency)}
            </Button>
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirming}
        title={isFull ? 'Refund the full remaining amount?' : 'Refund this amount?'}
        message={`${formatCents(cents, refundable.currency)} will be returned to the customer through Stripe. This cannot be undone.`}
        confirmLabel="Send refund"
        cancelLabel="Cancel"
        destructive
        onCancel={() => setConfirming(false)}
        onConfirm={submit}
      />
    </Card>
  );
};
