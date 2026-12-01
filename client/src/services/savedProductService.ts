import apiClient from './api.client.js';
import { ApiResponse } from '../types/api.types.js';
import { AuthSession } from './authService.js';
import { ProductItem } from '../components/storefront/ProductCard.js';

export const savedProductService = {
  async list(): Promise<ProductItem[]> {
    const res = await apiClient.get<ApiResponse<{ items: ProductItem[] }>>('/api/saved-products');
    return res.data.data?.items || [];
  },

  async save(product: ProductItem): Promise<ProductItem> {
    const res = await apiClient.post<ApiResponse<ProductItem>>('/api/saved-products', {
      id: product.id || product.sku,
      sku: product.sku,
      title: product.title,
      price: product.price,
      originalPrice: product.originalPrice,
      image: product.image,
      category: product.category,
      tag: product.tag,
      rating: product.rating,
    });
    return (res.data.data || product) as ProductItem;
  },

  async sync(items: ProductItem[]): Promise<ProductItem[]> {
    const res = await apiClient.post<ApiResponse<{ items: ProductItem[] }>>('/api/saved-products/sync', {
      items: items.map((p) => ({
        id: p.id || p.sku,
        sku: p.sku,
        title: p.title,
        price: p.price,
        originalPrice: p.originalPrice,
        image: p.image,
        category: p.category,
        tag: p.tag,
        rating: p.rating,
      })),
    });
    return res.data.data?.items || items;
  },

  async remove(idOrSku: string): Promise<void> {
    await apiClient.delete(`/api/saved-products/${encodeURIComponent(idOrSku)}`);
  },

  async clear(): Promise<void> {
    await apiClient.delete('/api/saved-products');
  },

  async registerCustomer(payload: { name: string; email: string; password: string }): Promise<AuthSession> {
    const res = await apiClient.post<ApiResponse<AuthSession>>('/api/auth/customer-register', payload);
    return res.data.data as AuthSession;
  },
};
