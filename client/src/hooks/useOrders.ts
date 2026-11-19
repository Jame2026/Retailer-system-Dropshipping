import { createEffect, createSignal } from 'solid-js';
import { orderService } from '../services/orderService';
import { Order, OrderFilterParams } from '../types/order.types';
export function useOrders(initialFilters: OrderFilterParams = {}) {
  const [orders, setOrders] = createSignal<Order[]>([]);
  const [total, setTotal] = createSignal(0);
  const [page, setPage] = createSignal(initialFilters.page || 1);
  const [limit] = createSignal(initialFilters.limit || 20);
  const [totalPages, setTotalPages] = createSignal(1);
  const [status, setStatus] = createSignal<string>(initialFilters.status || '');
  const [search, setSearch] = createSignal<string>(initialFilters.search || '');
  const [counts, setCounts] = createSignal<Record<string, number>>({});
  const [totalRevenue, setTotalRevenue] = createSignal(0);
  const [loading, setLoading] = createSignal(true);
  const [error, setError] = createSignal<string | null>(null);
  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await orderService.getOrders({
        page: page(),
        limit: limit(),
        status: status() as OrderFilterParams['status'],
        search: search()
      });
      setOrders(data.orders || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
      if (data.counts) setCounts(data.counts);
      if (data.totalRevenue !== undefined) setTotalRevenue(data.totalRevenue);
    } catch (err: any) {
      setError(err.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  };
  createEffect(fetchOrders);
  return {
    orders,
    total,
    page,
    setPage,
    limit,
    totalPages,
    status,
    setStatus,
    search,
    setSearch,
    counts,
    totalRevenue,
    loading,
    error,
    refresh: fetchOrders
  };
}
