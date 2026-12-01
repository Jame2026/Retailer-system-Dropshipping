import { cjMemoryCache } from '../utils/memoryCache.js';
import { cjProductService } from '../integrations/cj/cj.product.js';

export interface TrendingTopic {
  keyword: string;
  traffic: string;
  relatedQuery?: string;
}

export interface TrendingResult {
  geo: string;
  topics: TrendingTopic[];
  fetchedAt: string;
}

// Parse Google Trends RSS XML without a DOM parser (Node built-in)
function parseRss(xml: string): TrendingTopic[] {
  const items: TrendingTopic[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const title = (/<title><!\[CDATA\[(.*?)\]\]><\/title>/.exec(block) || /<title>(.*?)<\/title>/.exec(block))?.[1]?.trim();
    const traffic = (/<ht:approx_traffic>(.*?)<\/ht:approx_traffic>/.exec(block))?.[1]?.trim() || '';
    const related = (/<ht:news_item_title><!\[CDATA\[(.*?)\]\]>/.exec(block))?.[1]?.trim();

    if (title) {
      items.push({ keyword: title, traffic, relatedQuery: related });
    }
  }

  return items;
}

async function fetchTrendsRss(geo: string): Promise<TrendingTopic[]> {
  const url = `https://trends.google.com/trending/rss?geo=${geo.toUpperCase()}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; dropship-store/1.0)' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Google Trends RSS ${res.status}`);
  const xml = await res.text();
  return parseRss(xml);
}

// Map a trending keyword to CJ product search results (top 4)
async function productsForKeyword(keyword: string) {
  try {
    const result = await cjProductService.listProducts({ keyWord: keyword, pageNum: 1, pageSize: 4 });
    return (result.items || []).map((item) => ({
      id: item.id,
      sku: item.sku,
      title: item.title,
      price: item.price,
      originalPrice: item.originalPrice,
      image: item.image,
      category: item.category || 'General',
      tag: 'Trending',
      rating: item.rating || 4.8,
    }));
  } catch {
    return [];
  }
}

export const trendingService = {
  async getTrending(geo = 'US') {
    const cacheKey = `trending_${geo.toUpperCase()}`;
    return cjMemoryCache.fetchOrDedupe(cacheKey, 60 * 60 * 1000, async () => {
      const topics = await fetchTrendsRss(geo);
      // Take top 8 topics, fetch products for first 5 that return results
      const top = topics.slice(0, 8);
      const enriched: Array<TrendingTopic & { products: any[] }> = [];

      for (const topic of top) {
        const products = await productsForKeyword(topic.keyword);
        enriched.push({ ...topic, products });
        if (enriched.filter((t) => t.products.length > 0).length >= 5) break;
      }

      return {
        geo: geo.toUpperCase(),
        topics: enriched,
        fetchedAt: new Date().toISOString(),
      };
    });
  },
};
