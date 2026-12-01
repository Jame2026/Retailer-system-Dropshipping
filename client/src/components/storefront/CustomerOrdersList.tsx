import React, { useEffect, useState, useCallback } from 'react';
import { NavLink } from 'react-router-dom';
import { Package, RefreshCw, ShoppingBag } from 'lucide-react';
import { apiClient } from '../../services/api.client.js';
import { reorderService } from '../../services/reorderService.js';
import { useAuth } from '../../context/AuthContext.js';
import { useCart } from '../../context/CartContext.js';
import { useNotification } from '../../context/NotificationContext.js';
import { ConfirmDialog } from '../common/ConfirmDialog.js';
import { CustomerOrderCard, LiveOrder, LiveOrderItem } from './CustomerOrderCard.js';

export const CustomerOrdersList: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { addToCart } = useCart();
  const { showToast } = useNotification();
  const [orders, setOrders] = useState<LiveOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [reorderingKey, setReorderingKey] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<{ id: string; orderNumber: string } | null>(null);

  const fetchOrders = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    try {
      const res = await apiClient.get('/api/orders/my');
      setOrders(res.data?.data?.orders || []);
    } catch (err: any) {
      showToast('error', 'Failed to load orders', err?.message || 'Could not fetch your orders.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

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
      result.items.forEach((item, idx) => {
        const isLast = idx === result.items.length - 1;
        addToCart(item, item.quantity, isLast);
      });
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
          (resolved) =>
            (item.externalVariantId && resolved.variantId === item.externalVariantId) ||
            (item.storeSku && resolved.sku === item.storeSku) ||
            resolved.title === item.title
        ) || result.items[idx];

      if (!match) {
        throw new Error('Item is no longer available.');
      }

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
      <div className="py-14 text-center rounded-xl border border-zinc-200 bg-white p-8 space-y-3">
        <Package className="w-8 h-8 text-zinc-700 mx-auto" />
        <h3 className="text-sm font-bold text-zinc-900">Sign in to view orders</h3>
        <NavLink to="/account/login" state={{ from: '/user?tab=orders' }} className="inline-flex items-center px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-xs">
          Sign In
        </NavLink>
      </div>
    );
  }

  if (loading && orders.length === 0) {
    return (
      <div className="space-y-3">
        {[1, 2].map((i) => <div key={i} className="h-28 bg-white rounded-xl border border-zinc-200 animate-pulse" />)}
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="py-14 text-center rounded-xl border border-zinc-200 bg-white p-8 space-y-3">
        <Package className="w-8 h-8 text-zinc-400 mx-auto" />
        <h3 className="text-sm font-bold text-zinc-900">No orders yet</h3>
        <NavLink to="/shop" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-900 text-white font-semibold text-xs">
          <ShoppingBag className="w-3.5 h-3.5" /> Browse Shop
        </NavLink>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-zinc-900">Orders ({orders.length})</h3>
        <button type="button" onClick={fetchOrders} disabled={loading} className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 hover:text-zinc-900 disabled:opacity-50">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="space-y-3">
        {orders.map((order) => (
          <CustomerOrderCard
            key={order.id}
            order={order}
            cancellingId={cancelling}
            reorderingKey={reorderingKey}
            onRequestCancel={setCancelTarget}
            onReorderOrder={handleReorderOrder}
            onBuyAgainItem={handleBuyAgainItem}
          />
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Order"
        message={cancelTarget ? `Cancel order ${cancelTarget.orderNumber}? This can only be done within the 6h hold window.` : ''}
        confirmLabel="Cancel Order"
        destructive
        onCancel={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
};
