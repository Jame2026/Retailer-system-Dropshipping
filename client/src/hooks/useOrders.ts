import { useState, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { orderService } from '../services/orderService.js';
import { Order, OrderFilterParams } from '../types/order.types.js';
import { PaginatedData } from '../types/api.types.js';
import { queryKeys } from '../query/queryKeys.js';

type OrdersResponse = PaginatedData<Order>;

export function useOrders(initialFilters: OrderFilterParams = {}) {
  const [page, setPage] = useState(initialFilters.page || 1);
  const [limit] = useState(initialFilters.limit || 20);
  const [status, setStatus] = useState<string>(initialFilters.status || '');
  const [search, setSearch] = useState<string>(initialFilters.search || '');

  useEffect(() => {
    if (initialFilters.status !== undefined && initialFilters.status !== status) {
      setStatus(initialFilters.status);
      setPage(1);
    }
  }, [initialFilters.status]);

  useEffect(() => {
    if (initialFilters.search !== undefined && initialFilters.search !== search) {
      setSearch(initialFilters.search);
      setPage(1);
    }
  }, [initialFilters.search]);

  const filters = { page, limit, status, search };

  const { data, isLoading, error, refetch } = useQuery<OrdersResponse>({
    queryKey: queryKeys.orders.list(filters),
    queryFn: () => orderService.getOrders({ page, limit, status: status as any, search }),
  });

  const refresh = useCallback(() => {
    void refetch();
  }, [refetch]);

  return {
    orders: data?.orders || [],
    total: data?.total || 0,
    page,
    setPage,
    limit,
    totalPages: data?.totalPages || 1,
    status,
    setStatus: (v: string) => { setStatus(v); setPage(1); },
    search,
    setSearch: (v: string) => { setSearch(v); setPage(1); },
    counts: data?.counts || {},
    totalRevenue: data?.totalRevenue || 0,
    avgFulfillmentHours: data?.avgFulfillmentHours || 0,
    dailyOrderEvents: data?.dailyOrderEvents || [],
    countryStats: data?.countryStats || [],
    loading: isLoading,
    error: (error as Error | null)?.message ?? null,
    refresh,
  };
}