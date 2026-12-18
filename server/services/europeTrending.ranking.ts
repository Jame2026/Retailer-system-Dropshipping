/** European markets whose search trends and CJ warehouse stock feed the home page. */
export const EUROPE_MARKETS = ['DE', 'FR', 'GB', 'IT', 'ES'] as const;
export type EuropeMarket = (typeof EUROPE_MARKETS)[number];

export const TREND_MATCH_WEIGHT = 3;
/** Half a listing decade: EU stock lifts an item without outranking far more popular ones. */
export const EU_STOCK_WEIGHT = 0.5;
export const MAX_RANKED_ITEMS = 24;
const MIN_KEYWORD_TOKEN_LENGTH = 4;

export interface TrendCandidate {
  id: string;
  sku: string;
  title: string;
  price: number;
  image: string;
  category: string;
  listedNum: number;
}

export interface RankedTrendItem extends TrendCandidate {
  rank: number;
  score: number;
  trendMarkets: EuropeMarket[];
  matchedKeyword?: string;
  euStockMarkets: EuropeMarket[];
}

export type KeywordsByMarket = Partial<Record<EuropeMarket, string[]>>;
export type StockIdsByMarket = Partial<Record<EuropeMarket, Set<string>>>;

const normalize = (text: string) =>
  text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

function significantTokens(keyword: string): string[] {
  return normalize(keyword).split(' ').filter((token) => token.length >= MIN_KEYWORD_TOKEN_LENGTH);
}

/**
 * A title matches a search trend when every significant word of the trend is a whole word
 * of the title. Requiring all words keeps news trends ("bayern dortmund") from matching
 * products on one shared word.
 */
export function titleMatchesKeyword(title: string, keyword: string): boolean {
  const tokens = significantTokens(keyword);
  if (tokens.length === 0) return false;
  const titleWords = new Set(normalize(title).split(' '));
  return tokens.every((token) => titleWords.has(token));
}

function findTrendMatches(title: string, keywordsByMarket: KeywordsByMarket) {
  const trendMarkets: EuropeMarket[] = [];
  let matchedKeyword: string | undefined;
  for (const market of EUROPE_MARKETS) {
    const keyword = keywordsByMarket[market]?.find((kw) => titleMatchesKeyword(title, kw));
    if (!keyword) continue;
    trendMarkets.push(market);
    matchedKeyword ??= keyword;
  }
  return { trendMarkets, matchedKeyword };
}

function marketsStocking(id: string, stockIdsByMarket: StockIdsByMarket): EuropeMarket[] {
  return EUROPE_MARKETS.filter((market) => stockIdsByMarket[market]?.has(id));
}

/** log10 keeps a 24k-listing product from burying every European signal. */
export function listingScore(listedNum: number): number {
  return Math.log10(1 + Math.max(0, listedNum));
}

export function scoreTrendItem(trendMarketCount: number, hasEuStock: boolean, listedNum: number): number {
  return trendMarketCount * TREND_MATCH_WEIGHT + (hasEuStock ? EU_STOCK_WEIGHT : 0) + listingScore(listedNum);
}

function dedupeById(candidates: TrendCandidate[]): TrendCandidate[] {
  const byId = new Map<string, TrendCandidate>();
  for (const candidate of candidates) {
    const existing = byId.get(candidate.id);
    if (!existing || candidate.listedNum > existing.listedNum) byId.set(candidate.id, candidate);
  }
  return [...byId.values()];
}

export function rankEuropeTrending(
  candidates: TrendCandidate[],
  keywordsByMarket: KeywordsByMarket,
  stockIdsByMarket: StockIdsByMarket,
  limit = MAX_RANKED_ITEMS,
): RankedTrendItem[] {
  return dedupeById(candidates)
    .map((candidate) => {
      const { trendMarkets, matchedKeyword } = findTrendMatches(candidate.title, keywordsByMarket);
      const euStockMarkets = marketsStocking(candidate.id, stockIdsByMarket);
      const score = scoreTrendItem(trendMarkets.length, euStockMarkets.length > 0, candidate.listedNum);
      return { ...candidate, rank: 0, score, trendMarkets, matchedKeyword, euStockMarkets };
    })
    .sort((a, b) => b.score - a.score || b.listedNum - a.listedNum)
    .slice(0, limit)
    .map((item, index) => ({ ...item, rank: index + 1 }));
}
