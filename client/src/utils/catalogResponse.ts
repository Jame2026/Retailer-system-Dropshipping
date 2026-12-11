import type { PaginatedData } from '../types/api.types.js';
import type { StorefrontMeta } from '../services/catalogService.js';

export function assertStorefrontProductsResponse<T>(data: unknown): asserts data is PaginatedData<T> {
  if (!data || typeof data !== 'object' || !Array.isArray((data as { items?: unknown }).items)) {
    throw new Error('The catalog response was invalid. Please try again.');
  }
}

export function assertStorefrontMetaResponse(data: unknown): asserts data is StorefrontMeta {
  if (!data || typeof data !== 'object') {
    throw new Error('The category response was invalid. Please try again.');
  }
  const meta = data as Partial<StorefrontMeta>;
  if (!Array.isArray(meta.categories) || !Array.isArray(meta.brands)) {
    throw new Error('The category response was invalid. Please try again.');
  }
}
