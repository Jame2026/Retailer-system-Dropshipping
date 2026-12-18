import apiClient from './api.client.js';
import { ApiResponse, PaginatedData } from '../types/api.types.js';
import { SkuMapping, PricingFormulaInput, PricingFormulaResult, PricingRulesDTO } from '../types/catalog.types.js';
import { ProductItem } from '../components/storefront/ProductCard.js';
import { clientApiCache } from './apiCache.js';
import type { EuropeTrendingResult } from '../types/trending.types.js';
import { assertStorefrontMetaResponse, assertStorefrontProductsResponse } from '../utils/catalogResponse.js';

export interface StorefrontFilterParams {
  category?: string;
  tag?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  brand?: string;
  sortBy?: string;
  page?: number;
  limit?: number;
}

export interface StorefrontMeta {
  categories: Array<{ name: string; count: number; id?: string }>;
  brands: Array<{ name: string; count: number }>;
  totalProducts: number;
}

export const catalogService = {
  async getStorefrontProducts(
    params?: StorefrontFilterParams,
    forceRefresh = false
  ): Promise<PaginatedData<ProductItem>> {
    const cacheKey = `sf_products_${JSON.stringify(params || {})}`;
    return clientApiCache.dedupeAndCache(
      cacheKey,
      async (signal) => {
        try {
          const response = await apiClient.get<ApiResponse<PaginatedData<ProductItem>>>(
            '/api/catalog/products',
            { params, signal }
          );
          const data = response.data.data;
          assertStorefrontProductsResponse<ProductItem>(data);
          return data;
        } catch (err: any) {
          if (err.name === 'CanceledError' || err.message === 'canceled') {
            throw err;
          }
          console.error('Failed to fetch storefront products from backend', err);
          throw err;
        }
      },
      { ttlMs: 180_000, forceRefresh, group: 'storefront_products' }
    );
  },

  async getStorefrontProductById(id: string, forceRefresh = false): Promise<ProductItem | null> {
    const cacheKey = `sf_prod_${id}`;
    return clientApiCache.dedupeAndCache(
      cacheKey,
      async (signal) => {
        try {
          const response = await apiClient.get<ApiResponse<ProductItem>>(
            `/api/catalog/products/${id}`,
            { signal }
          );
          if (response.data.data) {
            return response.data.data;
          }
        } catch (err: any) {
          if (err.name === 'CanceledError' || err.message === 'canceled') throw err;
          if (err?.response?.status === 404) return null;
          console.error(`Failed to fetch product ${id}`, err);
          throw err;
        }
        return null;
      },
      { ttlMs: 600_000, forceRefresh }
    );
  },

  async getStorefrontMeta(forceRefresh = false): Promise<StorefrontMeta> {
    return clientApiCache.dedupeAndCache(
      'sf_meta',
      async (signal) => {
        const response = await apiClient.get<ApiResponse<StorefrontMeta>>(
          '/api/catalog/categories',
          { signal }
        );
        const data = response.data.data;
        assertStorefrontMetaResponse(data);
        return data;
      },
      { ttlMs: 600_000, forceRefresh }
    );
  },
  async getMappings(page = 1, limit = 50, search?: string, filter?: string): Promise<PaginatedData<SkuMapping>> {
    const response = await apiClient.get<ApiResponse<PaginatedData<SkuMapping>>>('/api/catalog/mappings', {
      params: {
        page,
        limit,
        ...(search?.trim() ? { search: search.trim() } : {}),
        ...(filter && filter !== 'ALL' ? { filter } : {}),
      },
    });
    return response.data.data || { items: [], total: 0, page: 1, limit: 50, totalPages: 1 };
  },

  async saveMapping(mapping: Partial<SkuMapping>): Promise<SkuMapping> {
    const response = await apiClient.post<ApiResponse<SkuMapping>>('/api/catalog/mappings', mapping);
    clientApiCache.invalidate();
    return response.data.data as SkuMapping;
  },

  async deleteMapping(id: string): Promise<void> {
    await apiClient.delete(`/api/catalog/mappings/${id}`);
    clientApiCache.invalidate();
  },

  async calculatePricePreview(payload: PricingFormulaInput): Promise<PricingFormulaResult> {
    const response = await apiClient.post<ApiResponse<PricingFormulaResult>>('/api/catalog/pricing-preview', payload);
    return response.data.data as PricingFormulaResult;
  },

  async getPricingRules(): Promise<PricingRulesDTO> {
    const response = await apiClient.get<ApiResponse<PricingRulesDTO>>('/api/catalog/pricing-rules');
    return response.data.data || {
      globalMultiplier: 2.5,
      shippingBuffer: 3.0,
      charmPricingEnabled: true,
      charmCents: 0.99,
      minMarginPercent: 40.0,
      holdDurationMinutes: 360,
      autoDispatchEnabled: true,
      maxAutoFulfillAmount: 300.0,
      lowBalanceThreshold: 100.0,
      currencySymbol: '$',
    };
  },

  async savePricingRules(rules: PricingRulesDTO): Promise<{ data: PricingRulesDTO; updatedCount?: number }> {
    const response = await apiClient.post<ApiResponse<PricingRulesDTO>>('/api/catalog/pricing-rules', rules);
    clientApiCache.invalidate();
    return {
      data: response.data.data as PricingRulesDTO,
      updatedCount: (response.data as any).updatedCount,
    };
  },

  async getTrending(geo = 'US') {
    return clientApiCache.dedupeAndCache(
      `trending_${geo}`,
      async (signal) => {
        const response = await apiClient.get('/api/catalog/trending', { params: { geo }, signal });
        return response.data.data;
      },
      { ttlMs: 60 * 60 * 1000 }
    );
  },

  async getEuropeTrending(signal?: AbortSignal): Promise<EuropeTrendingResult> {
    const response = await apiClient.get<ApiResponse<EuropeTrendingResult>>('/api/catalog/trending/europe', { signal });
    return response.data.data as EuropeTrendingResult;
  },
};
