import { useParams, useNavigate } from '@solidjs/router';
import { createSignal, Show, type ParentComponent } from 'solid-js';
import { PageContainer } from '../components/layout/PageContainer';
import { useOrderDetail } from '../hooks/useOrderDetail';
import { OrderTimeline } from '../components/modules/orders/OrderTimeline';
import { AddressEditorModal } from '../components/modules/orders/AddressEditorModal';
import { ManualRetryModal } from '../components/modules/orders/ManualRetryModal';
import { CancelOrderModal } from '../components/modules/orders/CancelOrderModal';
import { OrderItemsCard } from '../components/modules/orders/OrderItemsCard';
import { OrderShippingAddressCard } from '../components/modules/orders/OrderShippingAddressCard';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { formatDate } from '../utils/formatDate';
import { orderService } from '../services/orderService';
import { useNotification } from '../context/NotificationContext';
import { OrderHoldBanner } from '../components/modules/orders/OrderHoldBanner';
import { ArrowLeft, SlidersHorizontal, RefreshCw, Ban } from 'lucide-solid';

export const OrderDetailPage: ParentComponent = () => {
  const params = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useNotification();
  const { order, loading, refresh } = useOrderDetail(() => params.id);
  const [isAddressModalOpen, setIsAddressModalOpen] = createSignal(false);
  const [isRetryModalOpen, setIsRetryModalOpen] = createSignal(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = createSignal(false);
  const [isSyncing, setIsSyncing] = createSignal(false);
  const [isReleasing, setIsReleasing] = createSignal(false);

  const handleSyncCj = async () => {
    const current = order();
    if (!current) return;
    try {
      setIsSyncing(true);
      const updated = await orderService.syncCjStatus(current.id);
      showToast('success', 'CJ Status Synced', `Live status: ${updated.status}`);
      await refresh();
    } catch (err: any) {
      showToast('error', 'Sync Failed', err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleReleaseNow = async () => {
    const current = order();
    if (!current) return;
    try {
      setIsReleasing(true);
      await orderService.manualOverride({ orderId: current.id, action: 'RELEASE_NOW' });
      showToast('success', 'Dispatched to Supplier', 'Hold buffer released. Sent to CJ Dropshipping.');
      await refresh();
    } catch (err: any) {
      showToast('error', 'Release Failed', err.message);
    } finally {
      setIsReleasing(false);
    }
  };

  return (
    <Show
      when={!loading()}
      fallback={<PageContainer title="Loading Order..."><div class="py-24 text-center text-slate-500">Loading order details...</div></PageContainer>}
    >
      <Show
        when={order()}
        fallback={
          <PageContainer title="Order Not Found">
            <div class="py-24 text-center text-slate-500 space-y-4">
              <p>The requested dropshipping order could not be found.</p>
              <Button variant="secondary" onClick={() => navigate('/admin/orders')}>Return to Orders</Button>
            </div>
          </PageContainer>
        }
      >
        {(currentOrder) => {
          const isHold = () => currentOrder().status === 'PENDING_HOLD';
          const canSync = () => ['DISPATCHED_TO_SUPPLIER', 'SUPPLIER_PROCESSING', 'SHIPPED'].includes(currentOrder().status);
          const canCancel = () => !['CANCELLED', 'DELIVERED'].includes(currentOrder().status);

          return (
            <PageContainer
              title={`Order ${currentOrder().orderNumber}`}
              subtitle={`Placed on ${formatDate(currentOrder().orderCreatedAt)}`}
              action={
                <div class="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={() => navigate('/admin/orders')}><ArrowLeft class="w-3.5 h-3.5" />Back to Orders</Button>
                  {canSync() && <Button variant="outline" size="sm" isLoading={isSyncing()} onClick={handleSyncCj}><RefreshCw class="w-3.5 h-3.5" />Sync Tracking</Button>}
                  <Button variant="secondary" size="sm" onClick={() => setIsRetryModalOpen(true)}><SlidersHorizontal class="w-3.5 h-3.5" />Manage Actions</Button>
                  {canCancel() && <Button variant="danger" size="sm" onClick={() => setIsCancelModalOpen(true)}><Ban class="w-3.5 h-3.5" />Cancel Order</Button>}
                </div>
              }
            >
              {isHold() && <OrderHoldBanner holdExpiresAt={currentOrder().holdExpiresAt} onReleaseNow={handleReleaseNow} isReleasing={isReleasing()} onEditAddress={() => setIsAddressModalOpen(true)} />}
              <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div class="lg:col-span-2 space-y-6">
                  <OrderItemsCard items={currentOrder().items} totalPrice={currentOrder().totalPrice} currency={currentOrder().currency} />
                  <OrderShippingAddressCard
                    shippingName={currentOrder().shippingName}
                    customerEmail={currentOrder().customerEmail}
                    customerPhone={currentOrder().customerPhone}
                    shippingAddress1={currentOrder().shippingAddress1}
                    shippingAddress2={currentOrder().shippingAddress2}
                    shippingCity={currentOrder().shippingCity}
                    shippingProvince={currentOrder().shippingProvince}
                    shippingZip={currentOrder().shippingZip}
                    shippingCountry={currentOrder().shippingCountry}
                    shippingCountryCode={currentOrder().shippingCountryCode}
                    onEdit={() => setIsAddressModalOpen(true)}
                  />
                </div>
                <div class="space-y-6">
                  <Card className="space-y-4">
                    <div class="flex items-center justify-between pb-3 border-b border-slate-100">
                      <h3 class="text-sm font-bold text-slate-900">Order Status</h3>
                      <Badge status={currentOrder().status} />
                    </div>
                    <OrderTimeline order={currentOrder()} />
                  </Card>
                </div>
              </div>
              <AddressEditorModal
                isOpen={isAddressModalOpen()}
                onClose={() => setIsAddressModalOpen(false)}
                orderId={currentOrder().id}
                initialAddress={{
                  shippingName: currentOrder().shippingName,
                  shippingAddress1: currentOrder().shippingAddress1,
                  shippingAddress2: currentOrder().shippingAddress2,
                  shippingCity: currentOrder().shippingCity,
                  shippingProvince: currentOrder().shippingProvince,
                  shippingZip: currentOrder().shippingZip,
                  customerPhone: currentOrder().customerPhone,
                }}
                onSave={async (data) => {
                  await orderService.updateAddress(currentOrder().id, data);
                  await refresh();
                }}
              />
              <ManualRetryModal isOpen={isRetryModalOpen()} onClose={() => setIsRetryModalOpen(false)} orderId={currentOrder().id} orderNumber={currentOrder().orderNumber} orderStatus={currentOrder().status} holdExpiresAt={currentOrder().holdExpiresAt} currentSupplier={currentOrder().supplierType} onSuccess={refresh} />
              <CancelOrderModal isOpen={isCancelModalOpen()} onClose={() => setIsCancelModalOpen(false)} orderId={currentOrder().id} orderNumber={currentOrder().orderNumber} supplierOrderId={currentOrder().supplierOrderId} onSuccess={refresh} />
            </PageContainer>
          );
        }}
      </Show>
    </Show>
  );
};
