import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, Settings2 } from 'lucide-react';
import { PageContainer } from '../components/layout/PageContainer.js';
import { Card } from '../components/common/Card.js';
import { Button } from '../components/common/Button.js';
import { EmptyState } from '../components/common/EmptyState.js';
import { ErrorState } from '../components/common/ErrorState.js';
import { Pagination } from '../components/common/Pagination.js';
import { usePaymentsList } from '../hooks/usePaymentsList.js';
import { paymentsAdminService } from '../services/paymentsAdminService.js';
import { PaymentFiltersBar } from '../components/modules/payments/PaymentFiltersBar.js';
import { PaymentsTable } from '../components/modules/payments/PaymentsTable.js';
import { TestModeBanner } from '../components/modules/payments/TestModeBanner.js';
import type { PaymentSettings } from '../types/payments.types.js';

/** Admin → Payments (DS-37). */
export const PaymentsPage: React.FC = () => {
  const { filters, data, loading, error, applyFilters, goToPage, reload } = usePaymentsList();
  const [settings, setSettings] = useState<PaymentSettings | null>(null);

  // Only for the mode banner; the list itself does not depend on it.
  useEffect(() => {
    paymentsAdminService.getSettings().then(setSettings).catch(() => setSettings(null));
  }, []);

  return (
    <PageContainer
      title="Payments"
      subtitle="Track customer payments, refunds, and disputes."
      action={
        <Link to="/admin/payments/settings">
          <Button variant="outline" size="sm">
            <Settings2 className="w-3.5 h-3.5" /> Payment settings
          </Button>
        </Link>
      }
    >
      <div className="space-y-6">
        <TestModeBanner settings={settings} />
        {error && <ErrorState variant="banner" title="Could not load payments" message={error} onRetry={reload} />}

        <Card className="space-y-5">
          <PaymentFiltersBar filters={filters} statusCounts={data.statusCounts} onChange={applyFilters} />

          {loading ? (
            <p className="text-sm text-slate-500 py-8 text-center">Loading payments…</p>
          ) : data.payments.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="w-6 h-6 text-slate-400" />}
              title="No payments yet"
              description="Payments appear here once a customer pays through Stripe checkout."
            />
          ) : (
            <>
              <PaymentsTable rows={data.payments} />
              <Pagination
                page={data.pagination.page}
                totalPages={data.pagination.pages}
                totalCount={data.pagination.total}
                pageSize={data.pagination.limit}
                onPageChange={goToPage}
              />
            </>
          )}
        </Card>
      </div>
    </PageContainer>
  );
};

export default PaymentsPage;
