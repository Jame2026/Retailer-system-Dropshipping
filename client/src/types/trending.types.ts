/** Mirrors `EuropeTrendingResult` from server/services/europeTrending.service.ts. */
export type EuropeMarket = 'DE' | 'FR' | 'GB' | 'IT' | 'ES';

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
  markets: EuropeMarket[];
  items: EuropeTrendingItem[];
  unavailableTrendMarkets: EuropeMarket[];
  fetchedAt: string;
}

export const MARKET_NAMES: Record<EuropeMarket, string> = {
  DE: 'Germany',
  FR: 'France',
  GB: 'United Kingdom',
  IT: 'Italy',
  ES: 'Spain',
};

