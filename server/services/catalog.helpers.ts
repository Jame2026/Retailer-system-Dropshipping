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
    originalPrice: Math.round(pricing.sellingPrice * 1.5 * 100) / 100,
    image: detail.productImage,
    images,
    category: detail.categoryName || 'General',
    brand: 'CJ Factory Wholesale',
    rating: 4.8,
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

export function resolveCategoryFilter(category?: string): string | undefined {
  if (!category || category.toLowerCase() === 'all categories') return undefined;
  return category;
}

export function mapCjProductToStorefront(item: any): StorefrontProduct {
  const defaultTag = Number(item.wholesaleCost) > 40 ? 'HOT' : 'NEW';
  return {
    id: item.id,
    sku: item.sku,
    title: item.title,
    price: item.price,
    originalPrice: item.originalPrice,
    image: item.image,
    tag: (item.tag as StorefrontProduct['tag']) || defaultTag,
    isTrending: Boolean(item.isTrending),
    isPopular: Boolean(item.isPopular),
    category: item.category || 'General',
    brand: item.brand || 'CJ Factory Wholesale',
    rating: item.rating,
    wholesaleCost: item.wholesaleCost,
    inStock: true,
  };
}

export function sortStorefrontProducts(
  products: StorefrontProduct[],
  sortBy?: StorefrontFilterOptions['sortBy']
): StorefrontProduct[] {
  if (!sortBy) return products;
  const sorted = [...products];
  switch (sortBy) {
    case 'price-asc':
      return sorted.sort((a, b) => a.price - b.price);
    case 'price-desc':
      return sorted.sort((a, b) => b.price - a.price);
    case 'newest':
      return sorted.sort((a, b) => Number(b.tag === 'NEW') - Number(a.tag === 'NEW'));
    case 'featured':
    default:
      return sorted.sort(
        (a, b) =>
          Number(b.isTrending) + Number(b.isPopular) - (Number(a.isTrending) + Number(a.isPopular))
      );
  }
}

export function paginateCatalogResult(
  products: StorefrontProduct[],
  page: number,
  limit: number,
  hasTagFilter: boolean,
  cjTotal?: number
) {
  if (hasTagFilter) {
    const total = products.length;
    const start = (page - 1) * limit;
    return {
      items: products.slice(start, start + limit),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }
  const total = products.length === 0 ? 0 : cjTotal || products.length;
  return {
    items: products,
    total,
    page,
    limit,
    totalPages: total > 0 ? Math.ceil(total / limit) : 1,
  };
}
