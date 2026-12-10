import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { NavLink } from 'react-router-dom';
import { Package, RefreshCw, Search, ShoppingBag } from 'lucide-react';
import { apiClient } from '../../services/api.client.js';
import { reorderService } from '../../services/reorderService.js';
import { useAuth } from '../../context/AuthContext.js';
import { useCart } from '../../context/CartContext.js';
import { useNotification } from '../../context/NotificationContext.js';
import { ConfirmDialog } from '../common/ConfirmDialog.js';
import { ErrorState } from '../common/ErrorState.js';
import { CustomerOrderCard, LiveOrder, LiveOrderItem } from './CustomerOrderCard.js';

const ORDER_FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'PENDING_PAYMENT', label: 'Awaiting Payment' },
  { id: 'PENDING_HOLD', label: 'On Hold' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'SHIPPED', label: 'Shipped' },
  { id: 'DELIVERED', label: 'Delivered' },
  { id: 'CANCELLED', label: 'Cancelled' },
] as const;

export const CustomerOrdersList: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { addToCart } = useCart();
  const { showToast } = useNotification();
  const [orders, setOrders] = useState<LiveOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [reorderingKey, setReorderingKey] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<{ id: string; orderNumber: string } | null>(null);

  const fetchOrders = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get('/api/orders/my');
      setOrders(res.data?.data?.orders || []);
    } catch (err: any) {
      setError(err?.message || 'Could not fetch your orders.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter === 'IN_PROGRESS') {
        if (!['PROCESSING', 'HOLD_EXPIRED', 'DISPATCHED_TO_SUPPLIER', 'SUPPLIER_PROCESSING'].includes(order.status)) return false;
      } else if (statusFilter !== 'ALL' && order.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        order.orderNumber.toLowerCase().includes(q) ||
        order.items.some((item) => item.title.toLowerCase().includes(q))
      );
    });
  }, [orders, statusFilter, searchTerm]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    const { id, orderNumber } = cancelTarget;
    setCancelTarget(null);
    setCancelling(id);
    try {
      await apiClient.post(`/api/orders/${id}/cancel`);
      showToast('success', 'Order Cancelled', `Order ${orderNumber} has been cancelled.`);
      fetchOrders();
    } catch (err: any) {
      showToast('error', 'Cannot Cancel', err?.message || 'This order can no longer be cancelled.');
    } finally {
      setCancelling(null);
    }
  };

  const handleReorderOrder = async (order: LiveOrder) => {
    setReorderingKey(`order:${order.id}`);
    try {
      const result = await reorderService.reorderOrder(order.id);
      result.items.forEach((item, idx) => addToCart(item, item.quantity, idx === result.items.length - 1));
      showToast('success', 'Order Added to Cart', `${result.items.length} item(s) from ${order.orderNumber} added.`);
    } catch (err: any) {
      showToast('error', 'Reorder Failed', err?.message || 'Could not add order items to cart.');
    } finally {
      setReorderingKey(null);
    }
  };

  const handleBuyAgainItem = async (orderId: string, item: LiveOrderItem, idx: number) => {
    setReorderingKey(`item:${orderId}:${idx}`);
    try {
      const result = await reorderService.reorderOrder(orderId);
      const match =
        result.items.find(
          (r) =>
            (item.externalVariantId && r.variantId === item.externalVariantId) ||
            (item.storeSku && r.sku === item.storeSku) ||
            r.title === item.title
        ) || result.items[idx];
      if (!match) throw new Error('Item is no longer available.');
      addToCart(match, Math.max(1, item.quantity), true);
      showToast('success', 'Added to Cart', `${match.title} is ready for checkout.`);
    } catch (err: any) {
      showToast('error', 'Buy Again Failed', err?.message || 'Could not add item to cart.');
    } finally {
      setReorderingKey(null);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="py-14 text-center rounded-xl border border-slate-200 bg-white p-8 space-y-3">
        <Package className="w-8 h-8 text-primary-dark mx-auto" />
        <h3 className="text-sm font-bold text-slate-900">Sign in to view orders</h3>
        <NavLink to="/account/login" state={{ from: '/user?tab=orders' }} className="inline-flex items-center px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white font-semibold text-xs transition-colors">
          Sign In
        </NavLink>
      </div>
    );
  }

  if (loading && orders.length === 0) {
    return (
      <div className="space-y-3">
        {[1, 2].map((i) => <div key={i} className="h-28 bg-white rounded-xl border border-slate-200 animate-pulse" />)}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {ORDER_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                statusFilter === f.id
                  ? 'bg-primary text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:border-primary hover:text-primary-dark'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-52">
            <Search className="w-3.5 h-3.5 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search order or item..."
              aria-label="Search orders"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-primary"
            />
          </div>
          <button type="button" onClick={fetchOrders} disabled={loading} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-primary hover:text-primary-dark disabled:opacity-50">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {error && <ErrorState variant="banner" title="Orders Sync Issue" message={error} onRetry={fetchOrders} isRetrying={loading} />}

      {orders.length === 0 && !error ? (
        <div className="py-14 text-center rounded-xl border border-slate-200 bg-white p-8 space-y-3">
          <Package className="w-8 h-8 text-slate-600 mx-auto" />
          <h3 className="text-sm font-bold text-slate-900">No orders yet</h3>
          <NavLink to="/shop" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white font-semibold text-xs">
            <ShoppingBag className="w-3.5 h-3.5" /> Browse Shop
          </NavLink>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="py-10 text-center rounded-xl border border-slate-200 bg-white p-6 space-y-2">
          <p className="text-sm font-semibold text-slate-700">No matching orders found</p>
          <button type="button" onClick={() => { setStatusFilter('ALL'); setSearchTerm(''); }} className="text-xs font-semibold text-primary-dark hover:underline">
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order) => (
            <CustomerOrderCard
              key={order.id} order={order} cancellingId={cancelling} reorderingKey={reorderingKey}
              onRequestCancel={setCancelTarget} onReorderOrder={handleReorderOrder} onBuyAgainItem={handleBuyAgainItem}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)} title="Cancel Order"
        message={cancelTarget ? `Cancel order ${cancelTarget.orderNumber}? This can only be done within the 6h hold window.` : ''}
        confirmLabel="Cancel Order" destructive onCancel={() => setCancelTarget(null)} onConfirm={handleConfirmCancel}
      />
    </div>
  );
};
