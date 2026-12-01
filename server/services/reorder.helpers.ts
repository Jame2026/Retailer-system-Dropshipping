import { AppError } from '../middleware/errorHandler.js';
import { catalogService, StorefrontProduct } from './catalog.service.js';

const FALLBACK_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80';
export const MAX_CATALOG_LOOKUPS = 24;
const LOOKUP_BATCH_SIZE = 6;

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

export interface StoredOrderItemInput {
  externalProductId: string | null;
  externalVariantId: string;
  title: string;
  variantTitle: string | null;
  storeSku: string;
  quantity: number;
  price: number;
  skuMapping?: { calculatedSellingPrice: number } | null;
}

export function createHttpError(message: string, statusCode: number): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  return err;
}

export function getLookupId(item: StoredOrderItemInput): string {
  return item.externalProductId || item.storeSku;
}

export type CatalogLookupFn = (id: string) => Promise<StorefrontProduct | null>;

export async function fetchCatalogMap(
  items: StoredOrderItemInput[],
  lookupFn: CatalogLookupFn = (id) => catalogService.getStorefrontProductById(id)
): Promise<Map<string, StorefrontProduct>> {
  const uniqueIds = Array.from(new Set(items.map(getLookupId).filter(Boolean))).slice(
    0,
    MAX_CATALOG_LOOKUPS
  );
  const catalogMap = new Map<string, StorefrontProduct>();

  for (let i = 0; i < uniqueIds.length; i += LOOKUP_BATCH_SIZE) {
    const batch = uniqueIds.slice(i, i + LOOKUP_BATCH_SIZE);
    const settled = await Promise.allSettled(batch.map((id) => lookupFn(id)));
    settled.forEach((result, idx) => {
      if (result.status === 'fulfilled' && result.value) {
        catalogMap.set(batch[idx], result.value);
      }
    });
  }

  return catalogMap;
}

export function resolveItemSnapshot(
  item: StoredOrderItemInput,
  catalogMap: Map<string, StorefrontProduct>
): ReorderCartItem {
  const lookupId = getLookupId(item);
  const product = catalogMap.get(lookupId);
  const variant = product?.variants?.find(
    (v) => v.vid === item.externalVariantId || v.sku === item.storeSku
  );

  const authoritativePrice =
    variant?.price ??
    product?.price ??
    item.skuMapping?.calculatedSellingPrice ??
    item.price;

  return {
    id: product?.id || item.externalProductId || item.storeSku,
    sku: variant?.sku || item.storeSku || product?.sku || lookupId,
    variantId: variant?.vid || item.externalVariantId || undefined,
    variantName: variant?.name || item.variantTitle || undefined,
    title: product?.title || item.title,
    price: Number(authoritativePrice.toFixed(2)),
    originalPrice: product?.originalPrice,
    image: variant?.image || product?.image || FALLBACK_PRODUCT_IMAGE,
    quantity: Math.max(1, item.quantity),
    category: product?.category || 'General',
  };
}
