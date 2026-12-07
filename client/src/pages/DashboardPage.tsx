import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Clock, DollarSign, RefreshCw, ShoppingBag, Upload } from 'lucide-react';
import { useOrders } from '../hooks/useOrders.js';
import { useNotification } from '../context/NotificationContext.js';
import { PageContainer } from '../components/layout/PageContainer.js';
import { ErrorState } from '../components/common/ErrorState.js';
import { ManualRetryModal } from '../components/modules/orders/ManualRetryModal.js';
import { sourcingService } from '../services/sourcingService.js';
import { orderService } from '../services/orderService.js';
import { Order } from '../types/order.types.js';
import { DashboardRow } from '../components/modules/dashboard/dashboard.types.js';
import { buildSimulatedOrderPayload, mapOrderToDashboardRow, exportOrdersToCsv } from '../components/modules/dashboard/dashboard.utils.js';
import { PlatformHealthCard } from '../components/modules/dashboard/PlatformHealthCard.js';
import { StatsCard } from '../components/modules/dashboard/StatsCard.js';
import { OverviewSplineChart } from '../components/modules/dashboard/OverviewSplineChart.js';
import { OrderStatusDonutChart } from '../components/modules/dashboard/OrderStatusDonutChart.js';
import { OrderDestinationsBarCard } from '../components/modules/dashboard/OrderDestinationsBarCard.js';
import { AlertsCard } from '../components/modules/dashboard/AlertsCard.js';
import { RecentOrdersTable } from '../components/modules/dashboard/RecentOrdersTable.js';
import { DashboardFooter } from '../components/modules/dashboard/DashboardFooter.js';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useNotification();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const {
    orders, refresh, counts, totalRevenue, avgFulfillmentHours,
    dailyOrderEvents, countryStats, total, loading, error: ordersError,
  } = useOrders({
    limit: 25,
    status: statusFilter as any,
    search: searchQuery,
  });

  const [selectedRetryOrder, setSelectedRetryOrder] = useState<Order | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isSyncingCj, setIsSyncingCj] = useState(false);
  const [isLoadingCj, setIsLoadingCj] = useState(true);
  const [cjAccount, setCjAccount] = useState({ connected: false, openId: '', balance: { amount: 0.0 } });

  useEffect(() => {
    sourcingService.getCjAccountInfo().then((data) => {
      if (data) {
        setCjAccount({ connected: Boolean(data.connected), openId: String(data.openId ?? ''), balance: { amount: data.balance?.amount ?? 0.0 } });
      }
    }).catch(() => {
      setCjAccount((prev) => ({ ...prev, connected: false }));
    }).finally(() => setIsLoadingCj(false));
  }, []);

  const handleRefreshCj = async () => {
    setIsSyncingCj(true);
    try {
      const data = await sourcingService.getCjAccountInfo(true);
      if (data) {
        setCjAccount({
          connected: Boolean(data.connected),
          openId: String(data.openId ?? ''),
          balance: { amount: data.balance?.amount ?? 0.0 },
        });
        showToast('success', 'CJ Health Verified', `Supplier ID #${data.openId ?? '—'} reachable.`);
      }
    } catch {
      showToast('error', 'CJ Ping Failed', 'Could not reach CJ Dropshipping API.');
    } finally {
      setIsSyncingCj(false);
    }
  };

  const handleSimulateOrder = async () => {
    try {
      setIsSimulating(true);
      const { num, payload } = buildSimulatedOrderPayload();
      await orderService.simulateOrder(payload);
      showToast('success', 'Order Simulated', `New order #${num} created in database.`);
      refresh();
    } catch (err: any) {
      showToast('error', 'Simulation Failed', err.message);
    } finally {
      setIsSimulating(false);
    }
  };

  const orderRows: DashboardRow[] = orders.map(mapOrderToDashboardRow);
  const displayRows = countryFilter ? orderRows.filter((r) => r.countryCode === countryFilter) : orderRows;
  const allOrdersCount = counts['ALL'] ?? total;
  const activeFilterLabel = [statusFilter ? `Status: ${statusFilter}` : '', countryFilter ? `Region: ${countryFilter}` : '']
    .filter(Boolean)
    .join(' · ');

  const handleActionClick = async (row: DashboardRow) => {
    if (!row.rawOrder) return;
    if (row.action === 'View') {
      navigate(`/admin/orders/${row.rawOrder.id}`);
      return;
    }
    if (row.action === 'Retry') {
      setSelectedRetryOrder(row.rawOrder);
      return;
    }
    setActionLoadingId(row.id);
    try {
      if (row.action === 'Sync') {
        await orderService.syncCjStatus(row.rawOrder.id);
        showToast('success', 'Status Synced', `Synced tracking for ${row.orderNumber}`);
      } else {
        await orderService.manualOverride({ orderId: row.rawOrder.id, action: 'RELEASE_NOW' });
        showToast('success', 'Order Released', `Dispatched ${row.orderNumber} to supplier.`);
      }
      refresh();
    } catch (err: any) {
      showToast('error', 'Action Failed', err.message);
    } finally {
      setActionLoadingId(null);
    }
  };

  const holdCount = (counts['PENDING_HOLD'] ?? 0) + (counts['HOLD_EXPIRED'] ?? 0);
  const issuesCount = (counts['FAILED_BILLING'] ?? 0) + (counts['MANUAL_REVIEW'] ?? 0);

  return (
    <PageContainer
      title="Dashboard"
      subtitle="Store overview and real-time order automation"
      action={
        <>
          <button
            type="button"
            onClick={() => refresh()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#0E8478] hover:text-[#0E8478] text-xs font-semibold text-slate-700 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button
            type="button"
            onClick={() => { exportOrdersToCsv(displayRows); showToast('success', 'Exported', 'Downloaded live CSV orders report.'); }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0E8478] hover:bg-[#0a6b61] text-white text-xs font-semibold transition-colors"
          >
            <Upload className="w-3.5 h-3.5" /> Export CSV
          </button>
        </>
      }
    >
      <PlatformHealthCard
        connected={cjAccount.connected} balanceAmount={cjAccount.balance?.amount}
        openId={cjAccount.openId} isSyncing={isSyncingCj} isLoadingBalance={isLoadingCj} onRefresh={handleRefreshCj}
      />

      {ordersError && (
        <ErrorState variant="banner" title="Orders Sync Warning" message={ordersError} onRetry={() => refresh()} isRetrying={loading} />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard title="Total Orders" numericValue={allOrdersCount} icon={<ShoppingBag className="w-5 h-5" />} subtitle="All tracked orders" />
        <StatsCard title="Gross Revenue" numericValue={totalRevenue} prefix="$" decimals={2} icon={<DollarSign className="w-5 h-5" />} subtitle="Paid store value" />
        <StatsCard title="Hold Queue" numericValue={holdCount} icon={<Clock className="w-5 h-5" />} subtitle="Inside 6h cancel protection" />
        <StatsCard title="Needs Review" numericValue={issuesCount} icon={<AlertTriangle className="w-5 h-5" />} subtitle="Failed billing or unmapped SKU" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7">
          <OverviewSplineChart events={dailyOrderEvents} orders={orders} totalRevenue={totalRevenue} ordersCount={allOrdersCount} avgFulfillmentHours={avgFulfillmentHours} />
        </div>
        <div className="lg:col-span-5">
          <OrderStatusDonutChart counts={counts} activeFilter={statusFilter} onSelectFilter={setStatusFilter} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 space-y-5">
          <AlertsCard countText={`${issuesCount + holdCount} Alert${issuesCount + holdCount === 1 ? '' : 's'}`} isActiveFilter={statusFilter === 'ISSUES'} onToggleFilter={() => setStatusFilter((prev) => (prev === 'ISSUES' ? '' : 'ISSUES'))} />
          <OrderDestinationsBarCard countryStats={countryStats} selectedCountry={countryFilter} onSelectCountry={setCountryFilter} />
        </div>
        <div className="lg:col-span-8">
          <RecentOrdersTable
            rows={displayRows} onActionClick={handleActionClick} onSimulateOrder={handleSimulateOrder}
            isSimulating={isSimulating} actionLoadingId={actionLoadingId}
            activeFilterLabel={activeFilterLabel}
            onClearFilter={() => { setStatusFilter(''); setCountryFilter(''); }}
          />
        </div>
      </div>

      <DashboardFooter searchQuery={searchQuery} onSearchChange={setSearchQuery} />

      {selectedRetryOrder && (
        <ManualRetryModal
          isOpen={!!selectedRetryOrder} onClose={() => setSelectedRetryOrder(null)}
          orderId={selectedRetryOrder.id} orderNumber={selectedRetryOrder.shopifyOrderNumber || selectedRetryOrder.orderNumber}
          orderStatus={selectedRetryOrder.status} holdExpiresAt={selectedRetryOrder.holdExpiresAt}
          currentSupplier={selectedRetryOrder.supplierType} onSuccess={refresh}
        />
      )}
    </PageContainer>
  );
};
