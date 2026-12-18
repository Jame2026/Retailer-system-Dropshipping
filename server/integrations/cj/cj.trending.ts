import { cjClient } from './cj.client.js';
import { transformCjListItem } from './cj.product.utils.js';
import { logger } from '../../utils/logger.js';
import type { TrendCandidate } from '../../services/europeTrending.ranking.js';

/** listV2 values from the CJ API 2.0 docs, checked against live responses on 2026-12-18. */
const CJ_TRENDING_PRODUCT_FLAG = 0;
const CJ_ORDER_BY_LISTING_COUNT = 1;
const CJ_MAX_PAGE_SIZE = 100;

/** CJ titles often carry seller jargon ("Dropshipping", "Hot Selling") that shoppers should not see. */
const SELLER_JARGON = /\b(dropshipping|drop shipping|hot selling|hot sale|cross-border)\b/gi;

export function customerTitle(title: string): string {
  return title.replace(SELLER_JARGON, ' ').replace(/\s{2,}/g, ' ').trim() || title;
}

function toCandidate(raw: any): TrendCandidate {
  const item = transformCjListItem(raw);
  return {
    id: item.id,
    sku: item.sku,
    title: customerTitle(item.title),
    price: item.price,
    image: item.image,
    category: item.category,
    listedNum: Number(raw.listedNum) || 0,
  };
}

async function fetchListV2(params: Record<string, unknown>): Promise<TrendCandidate[]> {
  try {
    const response: any = await cjClient.request('/product/listV2', 'GET', undefined, {
      size: CJ_MAX_PAGE_SIZE,
      orderBy: CJ_ORDER_BY_LISTING_COUNT,
      sort: 'desc',
      ...params,
    });
    const productList = response?.data?.content?.[0]?.productList;
    return Array.isArray(productList) ? productList.map(toCandidate) : [];
  } catch (error: any) {
    logger.error({ error: error.message, params }, 'CJ listV2 trending fetch failed');
    return [];
  }
}

export const cjTrendingService = {
  /** CJ's global "Trending products", most-listed first. */
  listTrendingProducts(page = 1): Promise<TrendCandidate[]> {
    return fetchListV2({ page, productFlag: CJ_TRENDING_PRODUCT_FLAG });
  },

  /** Most-listed products that CJ holds in stock in one country's warehouses. */
  listStockedInCountry(countryCode: string): Promise<TrendCandidate[]> {
    return fetchListV2({ page: 1, countryCode });
  },
};
