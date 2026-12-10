import { useQuery } from '@tanstack/react-query';
import { orderService } from '../services/orderService.js';
import { Order } from '../types/order.types.js';
import { queryKeys } from '../query/queryKeys.js';

export function useOrderDetail(orderId?: string) {
  const { data, isLoading, error, refetch } = useQuery<Order | null>({
    queryKey: queryKeys.orders.detail(orderId || ''),
    queryFn: () => orderService.getOrderById(orderId as string),
    enabled: !!orderId,
  });

  return {
    order: (data ?? null) as Order | null,
    loading: isLoading,
    error: (error as Error | null)?.message ?? null,
    refresh: refetch,
  };
}