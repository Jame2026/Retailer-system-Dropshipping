import { prisma } from '../database/client.js';
import { cjProductService } from '../integrations/cj/cj.product.js';
import { cjMemoryCache } from '../utils/memoryCache.js';
import { logger } from '../utils/logger.js';
import {
  StorefrontProduct,
  StorefrontFilterOptions,
  buildStorefrontProductDetail,
  matchesCatalogTag,
  resolveCategoryFilter,
  mapCjProductToStorefront,
  sortStorefrontProducts,
  paginateCatalogResult,
} from './catalog.helpers.js';
import { trendingService } from './trending.service.js';

export type { StorefrontProduct, StorefrontFilterOptions };

async function applySkuMappings(products: StorefrontProduct[]): Promise<StorefrontProduct[]> {
  try {
    const dbMappings = await prisma.skuMapping.findMany({ where: { isActive: true } });
    if (dbMappings.length === 0) return products;

    const dbProductMap = new Map(dbMappings.map((m) => [m.storeSku, m]));
    return products.map((prod) => {
      const match = dbProductMap.get(prod.sku) || dbProductMap.get(`CJ-${prod.sku}`);
      if (!match) return prod;
      return {
        ...prod,
        title: match.productName || prod.title,
        price: match.calculatedSellingPrice || prod.price,
      };
    });
  } catch (error) {
    logger.warn({ err: (error as Error).message }, 'Failed to load SKU mappings; keeping CJ prices');
    return products;
  }
}

function shouldFallbackToTrending(
  products: StorefrontProduct[],
  tagFilter: string,
  options: StorefrontFilterOptions
): boolean {
  return (
    products.length === 0 &&
    tagFilter.toLowerCase() === 'trending' &&
    !options.search &&
    !options.category &&
    options.minPrice === undefined &&
    options.maxPrice === undefined
  );
}

async function fetchTrendingFallback(): Promise<StorefrontProduct[]> {
  try {
    const trendData = await trendingService.getTrending('US');
    const seen = new Set<string>();
    return (trendData?.topics || [])
      .flatMap((t) => t.products || [])
      .filter((p) => {
        if (!p?.id || seen.has(p.id)) return false;
        seen.add(p.id);
        return true;
      });
  } catch (error) {
    logger.warn({ err: (error as Error).message }, 'Failed to fetch trending fallback products');
    return [];
  }
}

async function filterByTagWithFallback(
  products: StorefrontProduct[],
  tagFilter: string | undefined,
  options: StorefrontFilterOptions
): Promise<StorefrontProduct[]> {
  if (!tagFilter) return products;
  const filtered = products.filter((p) => matchesCatalogTag(p, tagFilter));
  if (shouldFallbackToTrending(filtered, tagFilter, options)) {
    return fetchTrendingFallback();
  }
  return filtered;
}

export class CatalogService {
  async getStorefrontProducts(options: StorefrontFilterOptions = {}) {
    const page = Math.max(1, options.page || 1);
    const limit = Math.max(1, options.limit || 16);
    const tagFilter = options.tag?.trim();
    const hasTagFilter = Boolean(tagFilter);

    try {
      const cjResult = await cjProductService.listProducts({
        keyWord: options.search || undefined,
        categoryId: resolveCategoryFilter(options.category),
        pageNum: hasTagFilter ? 1 : page,
        pageSize: hasTagFilter ? Math.max(limit * 4, 80) : limit,
        minPrice: options.minPrice,
        maxPrice: options.maxPrice,
      });

      const baseProducts = (cjResult.items || []).map(mapCjProductToStorefront);
      const mappedProducts = await applySkuMappings(baseProducts);
      const filteredProducts = await filterByTagWithFallback(mappedProducts, tagFilter, options);
      const sortedProducts = sortStorefrontProducts(filteredProducts, options.sortBy);

      return paginateCatalogResult(sortedProducts, page, limit, hasTagFilter, cjResult.total);
    } catch (error) {
      logger.warn({ err: (error as Error).message }, 'Failed to list storefront products');
      return { items: [], total: 0, page, limit, totalPages: 1 };
    }
  }

  async getStorefrontProductById(idOrSku: string): Promise<StorefrontProduct | null> {
    try {
      const detail = await cjProductService.getProductDetail(idOrSku);
      return detail ? buildStorefrontProductDetail(detail) : null;
    } catch (error) {
      logger.warn({ idOrSku, err: (error as Error).message }, 'Failed to fetch storefront product detail');
      return null;
    }
  }

  async getStorefrontMeta() {
    return cjMemoryCache.fetchOrDedupe('sf_storefront_meta', 1_800_000, async () => {
      try {
        const [cats, countRes] = await Promise.all([
          cjProductService.getCategories(),
          cjProductService.listProducts({ pageNum: 1, pageSize: 1 }).catch(() => ({ total: 0 })),
        ]);
        const totalProducts = countRes.total || 0;
        const categories = [
          { name: 'All Categories', count: totalProducts, id: '' },
          ...cats.map((c) => ({
            name: c.categoryName,
            count: c.children?.length || 0,
            id: c.categoryId,
          })),
        ];

        const brands = [
          { name: 'All Brands', count: totalProducts },
          { name: 'CJ Factory Wholesale', count: totalProducts },
        ];

        return { categories, brands, totalProducts };
      } catch (error) {
        logger.warn({ err: (error as Error).message }, 'Failed to load storefront metadata');
        return {
          categories: [{ name: 'All Categories', count: 0 }],
          brands: [{ name: 'All Brands', count: 0 }],
          totalProducts: 0,
        };
      }
    });
  }
}

export const catalogService = new CatalogService();
