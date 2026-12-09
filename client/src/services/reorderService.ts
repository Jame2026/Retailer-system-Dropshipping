import { apiClient } from './api.client.js';
import type { CartItem } from '../context/CartContext.js';
import type { PreviouslyOrderedProduct as SharedPreviouslyOrderedProduct } from '../../../server/shared/contracts.js';

/**
 * A reorder produces cart lines, so this is the cart's own item shape. It was a
 * byte-identical copy; an alias keeps the name this module's callers use while
 * leaving one definition to maintain. `import type` emits no runtime import, so
 * the service still does not pull in the React context.
 */
export type ReorderCartItem = CartItem;

/** Shared with the API. */
export type PreviouslyOrderedProduct = SharedPreviouslyOrderedProduct;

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
