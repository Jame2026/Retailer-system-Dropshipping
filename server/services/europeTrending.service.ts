import { cjMemoryCache } from '../utils/memoryCache.js';
import { logger } from '../utils/logger.js';
import { cjTrendingService } from '../integrations/cj/cj.trending.js';
import { fetchTrendsRss } from './trending.service.js';
import {
  EUROPE_MARKETS,
  EuropeMarket,
  KeywordsByMarket,
  RankedTrendItem,
  StockIdsByMarket,
  TrendCandidate,
  rankEuropeTrending,
} from './europeTrending.ranking.js';

const CACHE_KEY = 'europe_trending_v1';
const REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1000;
const CJ_TRENDING_PAGES = [1, 2];

/** The only fields a customer receives: no wholesale cost, supplier pid, listing count or score. */
export interface EuropeTrendingItem {
  id: string;
  sku: string;
  title: string;
  price: number;
  image: string;
  category: string;
  rank: number;
  trendMarkets: EuropeMarket[];
  matchedKeyword?: string;
  euStockMarkets: EuropeMarket[];
}

export interface EuropeTrendingResult {
  markets: readonly EuropeMarket[];
  items: EuropeTrendingItem[];
  unavailableTrendMarkets: EuropeMarket[];
  fetchedAt: string;
}

export function toCustomerItem(item: RankedTrendItem): EuropeTrendingItem {
  const { id, sku, title, price, image, category, rank } = item;
  const { trendMarkets, matchedKeyword, euStockMarkets } = item;
  return { id, sku, title, price, image, category, rank, trendMarkets, matchedKeyword, euStockMarkets };
}

async function loadSearchTrends() {
  const keywordsByMarket: KeywordsByMarket = {};
  const unavailableTrendMarkets: EuropeMarket[] = [];
  const results = await Promise.allSettled(EUROPE_MARKETS.map((market) => fetchTrendsRss(market)));
  results.forEach((result, index) => {
    const market = EUROPE_MARKETS[index];
    if (result.status === 'fulfilled') {
      keywordsByMarket[market] = result.value.map((topic) => topic.keyword);
      return;
    }
    unavailableTrendMarkets.push(market);
    logger.warn({ market, error: String(result.reason) }, 'Google Trends RSS unavailable for market');
  });
  return { keywordsByMarket, unavailableTrendMarkets };
}

/** CJ allows one request per second, so these run one after another through its limiter. */
async function loadCjCandidates() {
  const candidates: TrendCandidate[] = [];
  const stockIdsByMarket: StockIdsByMarket = {};
  for (const page of CJ_TRENDING_PAGES) {
    candidates.push(...(await cjTrendingService.listTrendingProducts(page)));
  }
  for (const market of EUROPE_MARKETS) {
    const stocked = await cjTrendingService.listStockedInCountry(market);
    stockIdsByMarket[market] = new Set(stocked.map((item) => item.id));
    candidates.push(...stocked);
  }
  return { candidates, stockIdsByMarket };
}

async function buildEuropeTrending(): Promise<EuropeTrendingResult> {
  const [{ keywordsByMarket, unavailableTrendMarkets }, { candidates, stockIdsByMarket }] =
    await Promise.all([loadSearchTrends(), loadCjCandidates()]);
  const ranked = rankEuropeTrending(candidates, keywordsByMarket, stockIdsByMarket);
  logger.info({ candidates: candidates.length, ranked: ranked.length }, 'Europe trending list rebuilt');
  return {
    markets: EUROPE_MARKETS,
    items: ranked.map(toCustomerItem),
    unavailableTrendMarkets,
    fetchedAt: new Date().toISOString(),
  };
}

export const europeTrendingService = {
  async getEuropeTrending(): Promise<EuropeTrendingResult> {
    const result = await cjMemoryCache.fetchOrDedupe(CACHE_KEY, REFRESH_INTERVAL_MS, buildEuropeTrending);
    // An empty list usually means CJ failed; keeping it for a day would hide the section until tomorrow.
    if (result.items.length === 0) cjMemoryCache.delete(CACHE_KEY);
    return result;
  },
};
