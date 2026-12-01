import { apiClient } from './api.client.js';

export interface ReorderCartItem {
  id: string;
  sku: string;
  variantId?: string;
  variantName?: string;
  title: string;
  price: number;
  originalPrice?: number;
  image: string;
  quantity: number;
  category?: string;
}

export interface PreviouslyOrderedProduct {
  id: string;
  sku: string;
  variantId?: string;
  variantName?: string;
  title: string;
  price: number;
  originalPrice?: number;
  image: string;
  category: string;
  lastOrderedAt: string;
  lastOrderNumber: string;
  timesOrdered: number;
  totalQuantity: number;
}

export interface ReorderOrderResult {
  orderId: string;
  orderNumber: string;
  items: ReorderCartItem[];
}

export const reorderService = {
  async getPreviouslyOrderedProducts(signal?: AbortSignal): Promise<PreviouslyOrderedProduct[]> {
    const res = await apiClient.get<{ success: boolean; data: PreviouslyOrderedProduct[] }>(
      '/api/orders/my/products',
      { signal }
    );
    return res.data.data || [];
  },

  async reorderOrder(orderId: string): Promise<ReorderOrderResult> {
    const res = await apiClient.post<{ success: boolean; data: ReorderOrderResult }>(
      `/api/orders/${encodeURIComponent(orderId)}/reorder`
    );
    return res.data.data;
  },
};
