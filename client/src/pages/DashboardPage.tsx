import React, { useState, useEffect } from 'react';
import { Download, SlidersHorizontal } from 'lucide-react';
import { useOrders } from '../hooks/useOrders.js';
import { useNotification } from '../context/NotificationContext.js';
import { ManualRetryModal } from '../components/modules/orders/ManualRetryModal.js';
import { sourcingService } from '../services/sourcingService.js';
import { orderService } from '../services/orderService.js';
import { Order } from '../types/order.types.js';
import { DashboardRow } from '../components/modules/dashboard/dashboard.types.js';
import { mapOrderToDashboardRow, exportOrdersToCsv } from '../components/modules/dashboard/dashboard.utils.js';
import { DashboardKpiRow } from '../components/modules/dashboard/DashboardKpiRow.js';
import { OverviewSplineChart } from '../components/modules/dashboard/OverviewSplineChart.js';
import { RecentOrdersTable } from '../components/modules/dashboard/RecentOrdersTable.js';
import { PlatformHealthCard } from '../components/modules/dashboard/PlatformHealthCard.js';
import { FulfillmentGauge } from '../components/modules/dashboard/FulfillmentGauge.js';
import { OrderStatusBreakdown } from '../components/modules/dashboard/OrderStatusBreakdown.js';

export const DashboardPage: React.FC = () => {
  const { showToast } = useNotification();
  const { orders, refresh, counts, totalRevenue, avgFulfillmentHours, total } = useOrders({ limit: 10 });
  const [selectedRetryOrder, setSelectedRetryOrder] = useState<Order | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isSyncingCj, setIsSyncingCj] = useState(false);
  const [isLoadingCj, setIsLoadingCj] = useState(true);
  const [filterOnlyIssues, setFilterOnlyIssues] = useState(false);
  const [cjAccount, setCjAccount] = useState({ connected: true, openId: '59360', balance: { amount: 0.0 } });

  useEffect(() => {
    sourcingService.getCjAccountInfo().then((data) => {
      if (data) setCjAccount({ connected: data.connected ?? true, openId: String(data.openId ?? '59360'), balance: { amount: data.balance?.amount ?? 0.0 } });
    }).catch(() => {}).finally(() => setIsLoadingCj(false));
  }, []);

  const handleRefreshCj = async () => {
    setIsSyncingCj(true);
    try {
      const data = await sourcingService.getCjAccountInfo(true);
      if (data) {
        setCjAccount({ connected: data.connected ?? true, openId: String(data.openId ?? '59360'), balance: { amount: data.balance?.amount ?? 0.0 } });
        showToast('success', 'CJ Health Verified', `Ping 200 OK — Supplier ID #${data.openId ?? '59360'}`);
      }
    } catch { showToast('error', 'CJ Ping Failed', 'Could not reach CJ Dropshipping API.'); }
    finally { setIsSyncingCj(false); }
  };

  const handleSimulateOrder = async () => {
    try {
      setIsSimulating(true);
      const num = Math.floor(1000 + Math.random() * 9000);
      const names = ['Michael Scott', 'Jessica Davis', 'David Miller', 'Alex Smith', 'Emma Watson'];
      const name = names[Math.floor(Math.random() * names.length)];
      await orderService.simulateOrder({
        id: Date.now().toString(), order_number: num, name: `#${num}`,
        created_at: new Date().toISOString(), financial_status: 'paid', currency: 'USD',
        total_price: (35 + Math.random() * 80).toFixed(2), subtotal_price: '30.00',
        email: `${name.toLowerCase().replace(' ', '.')}@example.com`,
        shipping_address: { name, address1: '123 Market Street', city: 'San Francisco', province: 'California', province_code: 'CA', zip: '94105', country: 'United States', country_code: 'US' },
      });
      showToast('success', 'Order Simulated', `New order #${num} created.`);
      refresh();
    } catch (err: any) { showToast('error', 'Simulation Failed', err.message); }
    finally { setIsSimulating(false); }
  };

  const handleActionClick = async (row: DashboardRow) => {
    if (!row.rawOrder) return;
    if (row.action === 'Retry') { setSelectedRetryOrder(row.rawOrder); return; }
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
    } catch (err: any) { showToast('error', 'Action Failed', err.message); }
    finally { setActionLoadingId(null); }
  };

  const handleExport = () => { exportOrdersToCsv(displayRows); showToast('success', 'Exported', 'Downloaded CSV report.'); };

  const orderRows: DashboardRow[] = orders.map(mapOrderToDashboardRow);
  const displayRows = filterOnlyIssues ? orderRows.filter((r) => ['Issue', 'Failed', 'Hold', 'Cancelled'].includes(r.status)) : orderRows;
  const shippedCount = (counts['SHIPPED'] ?? 0) + (counts['DELIVERED'] ?? 0);

  return (
    <div className="p-6 md:p-8 space-y-6 w-full flex-1">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">SALES OVERVIEW</h1>
          <p className="text-sm text-slate-500 mt-1 font-medium">Track sales performance, order automation, and supplier health in one place.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setFilterOnlyIssues(!filterOnlyIssues)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${filterOnlyIssues ? 'bg-[#0E8478] text-white shadow-sm' : 'bg-[#0E8478]/10 text-[#0E8478] hover:bg-[#0E8478]/20'}`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Filter By
          </button>
          <button type="button" onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all cursor-pointer shadow-xs"
          >
            <Download className="w-3.5 h-3.5" /> Export
          </button>
        </div>
      </div>

      <DashboardKpiRow totalRevenue={totalRevenue} totalOrders={total} cjBalance={cjAccount.balance.amount} isLoadingBalance={isLoadingCj} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5"><OverviewSplineChart totalRevenue={totalRevenue} ordersCount={total} avgFulfillmentHours={avgFulfillmentHours} /></div>
        <div className="lg:col-span-7"><RecentOrdersTable rows={displayRows} onActionClick={handleActionClick} onSimulateOrder={handleSimulateOrder} isSimulating={isSimulating} actionLoadingId={actionLoadingId} /></div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <PlatformHealthCard balanceAmount={cjAccount.balance?.amount} openId={cjAccount.openId} isSyncing={isSyncingCj} isLoadingBalance={isLoadingCj} onRefresh={handleRefreshCj} />
        <FulfillmentGauge shippedCount={shippedCount} totalCount={total} />
        <OrderStatusBreakdown counts={counts} total={total} />
      </div>

      {selectedRetryOrder && (
        <ManualRetryModal isOpen={!!selectedRetryOrder} onClose={() => setSelectedRetryOrder(null)} orderId={selectedRetryOrder.id}
          orderNumber={selectedRetryOrder.shopifyOrderNumber || selectedRetryOrder.orderNumber} orderStatus={selectedRetryOrder.status}
          holdExpiresAt={selectedRetryOrder.holdExpiresAt} currentSupplier={selectedRetryOrder.supplierType} onSuccess={refresh}
        />
      )}
    </div>
  );
};
