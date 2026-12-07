import { prisma } from '../database/client.js';
import { cjProductService } from '../integrations/cj/cj.product.js';
import { cjMemoryCache } from '../utils/memoryCache.js';
import {
  StorefrontProduct,
  StorefrontFilterOptions,
  buildStorefrontProductDetail,
  matchesCatalogTag,
} from './catalog.helpers.js';
import { trendingService } from './trending.service.js';

export type { StorefrontProduct, StorefrontFilterOptions };

export class CatalogService {
  async getStorefrontProducts(options: StorefrontFilterOptions = {}) {
    const page = Math.max(1, options.page || 1);
    const limit = Math.max(1, options.limit || 16);
    const tagFilter = options.tag?.trim();
    const hasTagFilter = Boolean(tagFilter);

    try {
      const cjResult = await cjProductService.listProducts({
        keyWord: options.search || undefined,
        categoryId: options.category && options.category.toLowerCase() !== 'all categories' ? options.category : undefined,
        pageNum: hasTagFilter ? 1 : page,
        pageSize: hasTagFilter ? Math.max(limit * 4, 80) : limit,
        minPrice: options.minPrice,
        maxPrice: options.maxPrice,
      });

      let products: StorefrontProduct[] = (cjResult.items || []).map((item: any) => ({
        id: item.id,
        sku: item.sku,
        title: item.title,
        price: item.price,
        originalPrice: item.originalPrice,
        image: item.image,
        tag: (item.tag as any) || (item.wholesaleCost && item.wholesaleCost > 40 ? 'HOT' : 'NEW'),
        isTrending: Boolean(item.isTrending),
        isPopular: Boolean(item.isPopular),
        category: item.category || 'General',
        brand: item.brand || 'CJ Factory Wholesale',
        rating: item.rating || 4.8,
        wholesaleCost: item.wholesaleCost,
        inStock: true,
      }));

      // Overlay customized SKU mappings from local database
      try {
        const dbMappings = await prisma.skuMapping.findMany({
          where: { isActive: true },
        });

        if (dbMappings.length > 0) {
          const dbProductMap = new Map(dbMappings.map((m) => [m.storeSku, m]));
          products = products.map((prod) => {
            const match = dbProductMap.get(prod.sku) || dbProductMap.get(`CJ-${prod.sku}`);
            if (match) {
              return {
                ...prod,
                title: match.productName || prod.title,
                price: match.calculatedSellingPrice || prod.price,
              };
            }
            return prod;
          });
        }
      } catch (dbErr) {
        // Keep real CJ products
      }

      if (tagFilter) {
        products = products.filter((p) => matchesCatalogTag(p, tagFilter));
        if (
          products.length === 0 &&
          tagFilter.toLowerCase() === 'trending' &&
          !options.search &&
          !options.category &&
          options.minPrice === undefined &&
          options.maxPrice === undefined
        ) {
          try {
            const trendData = await trendingService.getTrending('US');
            const seen = new Set<string>();
            products = (trendData?.topics || [])
              .flatMap((t) => t.products || [])
              .filter((p) => {
                if (!p?.id || seen.has(p.id)) return false;
                seen.add(p.id);
                return true;
              });
          } catch {
            // Keep empty when trending feed is unavailable
          }
        }
      }

      if (options.sortBy) {
        switch (options.sortBy) {
          case 'price-asc':
            products.sort((a, b) => a.price - b.price);
            break;
          case 'price-desc':
            products.sort((a, b) => b.price - a.price);
            break;
          case 'newest':
            products.sort((a, b) => (b.tag === 'NEW' ? 1 : 0) - (a.tag === 'NEW' ? 1 : 0));
            break;
          case 'featured':
          default:
            products.sort((a, b) => (b.rating || 0) - (a.rating || 0));
            break;
        }
      }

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

      const total = products.length === 0 ? 0 : (cjResult.total || products.length);

      return {
        items: products,
        total,
        page,
        limit,
        totalPages: total > 0 ? Math.ceil(total / limit) : 1,
      };
    } catch (error: any) {
      return {
        items: [],
        total: 0,
        page,
        limit,
        totalPages: 1,
      };
    }
  }

  async getStorefrontProductById(idOrSku: string): Promise<StorefrontProduct | null> {
    try {
      const detail = await cjProductService.getProductDetail(idOrSku);
      if (detail) {
        return buildStorefrontProductDetail(detail);
      }
    } catch {
      // Continue
    }

    return null;
  }

  async getStorefrontMeta() {
    return cjMemoryCache.fetchOrDedupe('sf_storefront_meta', 1800_000, async () => {
      try {
        const cats = await cjProductService.getCategories();
        const categories = [
          { name: 'All Categories', count: 4000, id: '' },
          ...cats.map((c) => ({
            name: c.categoryName,
            count: (c.children?.length || 0) + 120,
            id: c.categoryId,
          })),
        ];

        const brands = [
          { name: 'All Brands', count: 6000 },
          { name: 'CJ Factory Wholesale', count: 4200 },
          { name: 'Global Direct Hub', count: 1800 },
        ];

        let totalProducts = 0;
        try {
          const countRes = await cjProductService.listProducts({ pageNum: 1, pageSize: 1 });
          totalProducts = countRes.total || 0;
        } catch {
          totalProducts = 0;
        }

        return {
          categories,
          brands,
          totalProducts,
        };
      } catch {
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
