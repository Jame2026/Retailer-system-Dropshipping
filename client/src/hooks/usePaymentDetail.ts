import { useCallback, useEffect, useState } from 'react';
import { paymentsAdminService } from '../services/paymentsAdminService.js';
import type { PaymentDetail } from '../types/payments.types.js';

/** One payment, plus the refund action (DS-37). */
export function usePaymentDetail(orderId: string | undefined) {
  const [detail, setDetail] = useState<PaymentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refunding, setRefunding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orderId) return;
    setLoading(true);
    setError(null);
    try {
      setDetail(await paymentsAdminService.getPayment(orderId));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void load();
  }, [load]);

  /**
   * Sends the refund and reloads. The order's status is not expected to have
   * changed yet: Stripe's charge.refunded webhook is what moves it, and that
   * can land a moment later.
   */
  const refund = useCallback(
    async (body: { amountCents?: number; full?: boolean }) => {
      if (!orderId) return null;
      setRefunding(true);
      try {
        const result = await paymentsAdminService.refund(orderId, body);
        await load();
        return result;
      } finally {
        setRefunding(false);
      }
    },
    [orderId, load]
  );

  return { detail, loading, refunding, error, reload: load, refund };
}
