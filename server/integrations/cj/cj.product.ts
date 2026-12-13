import { cjClient } from './cj.client.js';
import { logger } from '../../utils/logger.js';
import { cjMemoryCache } from '../../utils/memoryCache.js';
import {
  CJCategoryItem,
  CJProductListParams,
  CJProductDetail,
  DEFAULT_CJ_CATEGORIES,
} from './cj.types.js';
import {
  transformCjListItem,
  transformCjDetail,
  resolveCjCategoryId,
} from './cj.product.utils.js';
import { registerCjCategoryTree } from './cj.category.mapper.js';

export type { CJProductVariant } from './cj.types.js';
export type {
  CJCategoryItem,
  CJProductListParams,
  CJProductDetail,
};

function isNonEmptyArray(value: unknown): value is any[] {
  return Array.isArray(value) && value.length > 0;
}

interface ParsedListArgs {
  page: number;
  size: number;
  keyword: string;
  categoryId?: string;
  countryCode?: string;
  minPrice?: number;
  maxPrice?: number;
}

function buildListV1Params(args: ParsedListArgs): Record<string, any> {
  return {
    pageNum: args.page,
    pageSize: args.size,
    ...(args.countryCode ? { countryCode: args.countryCode } : {}),
    ...(args.keyword ? { productNameEn: args.keyword } : {}),
    ...(args.categoryId ? { categoryId: args.categoryId } : {}),
    ...(args.minPrice !== undefined ? { minPrice: args.minPrice } : {}),
    ...(args.maxPrice !== undefined ? { maxPrice: args.maxPrice } : {}),
  };
}

function buildListV2Params(args: ParsedListArgs): Record<string, any> {
  return {
    page: args.page,
    size: args.size,
    ...(args.countryCode ? { countryCode: args.countryCode } : {}),
    ...(args.keyword ? { keyWord: args.keyword } : {}),
    ...(args.categoryId ? { categoryId: args.categoryId } : {}),
  };
}

function extractListContent(d: any): { rawItems: any[]; fallbackTotal?: number } {
  if (isNonEmptyArray(d.list)) return { rawItems: d.list };
  if (!Array.isArray(d.content)) return { rawItems: [] };

  const first = d.content[0];
  if (!first) return { rawItems: [] };
  if (Array.isArray(first.productList)) {
    return { rawItems: first.productList, fallbackTotal: first.total || first.productList.length };
  }
  if (Array.isArray(first.content)) {
    return { rawItems: first.content, fallbackTotal: first.total || first.content.length };
  }
  if (first.id || first.pid || first.sku || first.nameEn) {
    return { rawItems: d.content };
  }
  return { rawItems: [] };
}

function parseListResponse(response: any, page: number, size: number, categoryId?: string) {
  const d = response?.data;
  if (!d) return { items: [], total: 0, page, limit: size, totalPages: 1 };

  const { rawItems, fallbackTotal } = extractListContent(d);
  const totalCount = (d.total ?? d.totalRecords ?? 0) || fallbackTotal || rawItems.length;
  const currentPage = d.pageNum ?? d.pageNumber ?? page;
  const returnedSize = d.pageSize ?? size;
  const totalPages = d.totalPages ?? (totalCount > 0 ? Math.ceil(totalCount / returnedSize) : 1);
  const items = rawItems.map((item) => transformCjListItem(item, categoryId));

  return { items, total: totalCount, page: currentPage, limit: size, totalPages };
}

export class CJProductService {
  async getCategories(): Promise<CJCategoryItem[]> {
    return cjMemoryCache.fetchOrDedupe('cj_categories', 3_600_000, async () => {
      try {
        logger.info('Fetching live product categories from CJ Dropshipping API...');
        const response = await cjClient.request('/product/getCategory', 'GET');
        if (response?.data && Array.isArray(response.data) && response.data.length > 0) {
          registerCjCategoryTree(response.data);
          return response.data.map((cat: any) => ({
            categoryId: cat.categoryFirstId || cat.categoryId || String(cat.id),
            categoryName: cat.categoryFirstName || cat.categoryName || 'Category',
            categoryLevel: 1,
            children: (cat.categoryFirstList || cat.children || []).map((sub: any) => ({
              categoryId: sub.categorySecondId || sub.categoryId || String(sub.id),
              categoryName: sub.categorySecondName || sub.categoryName || 'Subcategory',
              categoryLevel: 2,
              parentId: cat.categoryFirstId || cat.categoryId,
            })),
          }));
        }
        return DEFAULT_CJ_CATEGORIES;
      } catch (error: any) {
        logger.error({ error: error.message }, 'Failed to fetch live CJ categories, using defaults');
        return DEFAULT_CJ_CATEGORIES;
      }
    });
  }

  private async fetchProductList(args: ParsedListArgs) {
    try {
      logger.info(
        { page: args.page, size: args.size, keyword: args.keyword, categoryId: args.categoryId, countryCode: args.countryCode },
        'Fetching products from CJ Dropshipping API'
      );

      let response = await cjClient.request('/product/list', 'GET', undefined, buildListV1Params(args));
      if (!isNonEmptyArray(response?.data?.list) && !isNonEmptyArray(response?.data?.content)) {
        const v2Res = await cjClient.request('/product/listV2', 'GET', undefined, buildListV2Params(args));
        if (v2Res?.data?.content || v2Res?.data?.list) {
          response = v2Res;
        }
      }

      return parseListResponse(response, args.page, args.size, args.categoryId);
    } catch (error: any) {
      logger.error({ error: error.message }, 'Failed to fetch CJ product list');
      return { items: [], total: 0, page: 1, limit: args.size, totalPages: 1 };
    }
  }

  async listProducts(params: CJProductListParams = {}) {
    const page = Math.max(1, params.page || params.pageNum || 1);
    const size = Math.max(1, Math.min(100, params.size || params.pageSize || 20));
    const keyword = (params.keyWord || params.keyword || '').trim();
    const categoryId = resolveCjCategoryId(params.categoryId);
    const countryCode = params.countryCode?.trim();

    const cacheKey = `cj_list_${page}_${size}_${keyword}_${categoryId || 'all'}_${params.minPrice || 0}_${params.maxPrice || 0}_${countryCode || 'all'}`;
    const args: ParsedListArgs = { page, size, keyword, categoryId, countryCode, minPrice: params.minPrice, maxPrice: params.maxPrice };

    return cjMemoryCache.fetchOrDedupe(cacheKey, 300_000, () => this.fetchProductList(args));
  }

  async getGlobalWarehouses() {
    return cjMemoryCache.fetchOrDedupe('cj_warehouses', 3_600_000, async () => {
      try {
        logger.info('Fetching supplier warehouses from CJ...');
        const response = await cjClient.request('/shop/inventorySyncSetting/supplierWarehouses', 'GET');
        if (response?.data && Array.isArray(response.data)) {
          return response.data.map((wh: any) => ({
            warehouseId: wh.warehouseId || wh.id,
            warehouseName: wh.warehouseName || wh.name,
            countryCode: wh.countryCode,
          }));
        }
        return response?.data || [];
      } catch (error: any) {
        logger.error({ error: error.message }, 'Failed to fetch CJ global warehouses');
        return [];
      }
    });
  }

  async getProductDetail(pid: string): Promise<CJProductDetail | null> {
    const cacheKey = `cj_detail_${pid}`;
    return cjMemoryCache.fetchOrDedupe(cacheKey, 1_800_000, async () => {
      try {
        logger.info({ pid }, 'Querying product detail from CJ /product/query');
        const response = await cjClient.request('/product/query', 'GET', undefined, { pid });

        if (response?.data) {
          return transformCjDetail(response.data, pid);
        }
        return null;
      } catch (error: any) {
        logger.error({ pid, error: error.message }, 'Failed to query CJ product detail');
        return null;
      }
    });
  }
}

export const cjProductService = new CJProductService();
