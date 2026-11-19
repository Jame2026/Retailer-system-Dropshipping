import { createEffect, createSignal, type Accessor } from 'solid-js';
import { orderService } from '../services/orderService';
import { Order } from '../types/order.types';
export function useOrderDetail(orderId?: string | Accessor<string | undefined>) {
  const [order, setOrder] = createSignal<Order | null>(null);
  const [loading, setLoading] = createSignal(true);
  const [error, setError] = createSignal<string | null>(null);
  const fetchDetail = async () => {
    const id = typeof orderId === 'function' ? orderId() : orderId;
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const data = await orderService.getOrderById(id);
      setOrder(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load order details');
    } finally {
      setLoading(false);
    }
  };
  createEffect(fetchDetail);
  return {
    order,
    loading,
    error,
    refresh: fetchDetail
  };
}
