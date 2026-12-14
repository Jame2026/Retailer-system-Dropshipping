import { CJProductDetail } from '../integrations/cj/cj.product.js';
import { pricingService } from './pricing.service.js';
import type { StorefrontProductVariant as SharedStorefrontProductVariant } from '../shared/contracts.js';

/** Shared with the storefront. */
export type StorefrontProductVariant = SharedStorefrontProductVariant;

export interface StorefrontProduct {
  id: string;
  sku: string;
  title: string;
  price: number;
  originalPrice?: number;
  image: string;
  images?: string[];
  tag?: 'NEW' | 'SALE' | 'HOT' | 'POPULAR' | 'Trending' | 'Popular';
  isTrending?: boolean;
  isPopular?: boolean;
  category: string;
  brand?: string;
  rating?: number;
  description?: string;
  inStock?: boolean;
  wholesaleCost?: number;
  variants?: StorefrontProductVariant[];
}

export interface StorefrontFilterOptions {
  category?: string;
  tag?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  brand?: string;
  sortBy?: 'featured' | 'price-asc' | 'price-desc' | 'newest';
  page?: number;
  limit?: number;
}

export function buildStorefrontProductDetail(detail: CJProductDetail): StorefrontProduct {
  const pricing = pricingService.calculateSellingPrice({
    baseCost: detail.sellPrice,
    shippingCost: 3.5,
  });

  const images = Array.from(
    new Set([detail.productImage, ...(detail.productImageSet || [])].filter(Boolean))
  );
  const variants: StorefrontProductVariant[] = (detail.variants || []).slice(0, 48).map((v) => {
    const vBase = Number(v.variantPrice) > 0 ? Number(v.variantPrice) : detail.sellPrice;
    const vPricing = pricingService.calculateSellingPrice({ baseCost: vBase, shippingCost: 3.5 });
    return {
      vid: v.vid,
      name: v.variantName || v.variantSku,
      sku: v.variantSku || detail.productSku,
      price: vPricing.sellingPrice,
      image: v.variantImage || detail.productImage,
      inventory: v.inventory,
      color: v.color,
      size: v.size,
      attributes: v.attributes,
    };
  });

  return {
    id: detail.pid,
    sku: detail.productSku || detail.pid,
    title: detail.productNameEn || detail.productName,
    price: pricing.sellingPrice,
    // No originalPrice: CJ returns no prior selling price, so a struck-through
    // "was" price would be invented rather than observed.
    image: detail.productImage,
    images,
    category: detail.categoryName || 'General',
    brand: 'CJ Factory Wholesale',
    description: detail.description,
    inStock: true,
    wholesaleCost: detail.sellPrice,
    variants,
  };
}

export function matchesCatalogTag(
  item: { tag?: string; isTrending?: boolean; isPopular?: boolean },
  rawTag: string,
): boolean {
  const q = rawTag.trim().toLowerCase();
  const itemTag = (item.tag || '').toLowerCase();
  if (q === 'trending') {
    return itemTag.includes('trending') || Boolean(item.isTrending) || itemTag === 'hot';
  }
  if (q === 'popular') {
    return itemTag.includes('popular') || Boolean(item.isPopular) || itemTag === 'hot';
  }
  return itemTag.includes(q);
}
