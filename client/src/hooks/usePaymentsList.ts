import { useCallback, useEffect, useState } from 'react';
import { paymentsAdminService } from '../services/paymentsAdminService.js';
import type { PaymentFilters, PaymentListResponse } from '../types/payments.types.js';

const EMPTY: PaymentListResponse = {
  payments: [],
  pagination: { page: 1, limit: 20, total: 0, pages: 1 },
  statusCounts: {},
};

/** Paginated, filterable payments list (DS-37). */
export function usePaymentsList(initial: PaymentFilters = {}) {
  const [filters, setFilters] = useState<PaymentFilters>({ page: 1, limit: 20, ...initial });
  const [data, setData] = useState<PaymentListResponse>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (next: PaymentFilters) => {
    setLoading(true);
    setError(null);
    try {
      // Empty strings would be sent as `status=`, which the API would treat as a filter.
      const cleaned = Object.fromEntries(
        Object.entries(next).filter(([, v]) => v !== '' && v !== undefined && v !== null)
      );
      setData(await paymentsAdminService.listPayments(cleaned));
    } catch (err) {
      setError((err as Error).message);
      setData(EMPTY);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(filters);
  }, [filters, load]);

  /** Any filter change returns to page 1; only an explicit page move keeps it. */
  const applyFilters = useCallback((patch: PaymentFilters) => {
    setFilters((prev) => ({ ...prev, ...patch, page: patch.page ?? 1 }));
  }, []);

  return {
    filters,
    data,
    loading,
    error,
    applyFilters,
    goToPage: (page: number) => setFilters((prev) => ({ ...prev, page })),
    reload: () => load(filters),
  };
}
