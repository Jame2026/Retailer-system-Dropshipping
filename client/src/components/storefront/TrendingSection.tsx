import React, { useEffect, useState } from 'react';
import { TrendingUp, Flame, RefreshCw, Globe } from 'lucide-react';
import { catalogService } from '../../services/catalogService.js';
import { ProductCard, ProductItem } from './ProductCard.js';
import { ProductGridSkeleton } from '../common/ProductGridSkeleton.js';

interface TrendingTopic {
  keyword: string;
  traffic: string;
  products: ProductItem[];
}

interface TrendingData {
  geo: string;
  topics: TrendingTopic[];
  fetchedAt: string;
}

const GEO_OPTIONS = [
  { code: 'US', label: '🇺🇸 US' },
  { code: 'GB', label: '🇬🇧 UK' },
  { code: 'CA', label: '🇨🇦 CA' },
  { code: 'AU', label: '🇦🇺 AU' },
  { code: 'DE', label: '🇩🇪 DE' },
];

export const TrendingSection: React.FC = () => {
  const [data, setData] = useState<TrendingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [activeTopic, setActiveTopic] = useState<string>('');
  const [geo, setGeo] = useState('US');

  const load = async (selectedGeo: string) => {
    setLoading(true);
    setError(false);
    try {
      const result = await catalogService.getTrending(selectedGeo);
      setData(result);
      const firstWithProducts = result?.topics?.find((t: TrendingTopic) => t.products?.length > 0);
      setActiveTopic(firstWithProducts?.keyword || result?.topics?.[0]?.keyword || '');
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(geo); }, [geo]);

  const activeTopicData = data?.topics?.find((t) => t.keyword === activeTopic);
  const products = activeTopicData?.products || [];

  return (
    <section className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#f0faf9] flex items-center justify-center">
            <TrendingUp className="w-4 h-4 text-[#0E8478]" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 leading-none">Trending Now</h2>
            <p className="text-[11px] text-slate-400 mt-0.5">Popular shopper searches by region</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Geo selector */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            <Globe className="w-3.5 h-3.5 text-slate-400 ml-1" />
            {GEO_OPTIONS.map((g) => (
              <button
                key={g.code}
                type="button"
                aria-pressed={geo === g.code}
                onClick={() => setGeo(g.code)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  geo === g.code ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {g.code}
              </button>
            ))}
          </div>

          {!loading && (
            <button
              type="button"
              onClick={() => load(geo)}
              aria-label="Refresh trends"
              className="p-1.5 rounded-lg text-slate-400 hover:text-[#0E8478] hover:bg-[#f0faf9] transition-colors"
              title="Refresh trends"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Topic pills */}
      {loading ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[1,2,3,4,5].map((n) => (
            <div key={n} className="h-8 w-28 rounded-full bg-slate-100 animate-pulse shrink-0" />
          ))}
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 text-sm text-slate-500 py-2">
          <span>Could not load trends.</span>
          <button type="button" onClick={() => load(geo)} className="text-[#0E8478] hover:underline text-xs font-medium">Retry</button>
        </div>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          {data?.topics?.filter((t) => t.products?.length > 0).map((topic) => {
            const active = activeTopic === topic.keyword;
            return (
              <button
                key={topic.keyword}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveTopic(topic.keyword)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all shrink-0 ${
                  active
                    ? 'bg-[#0E8478] text-white shadow-sm'
                    : 'bg-white border border-slate-200 text-slate-600 hover:border-[#0E8478] hover:text-[#0E8478]'
                }`}
              >
                <Flame className={`w-3 h-3 shrink-0 ${active ? 'text-white' : 'text-orange-400'}`} />
                {topic.keyword}
                {topic.traffic && (
                  <span className={`text-[10px] ${active ? 'text-white/70' : 'text-slate-400'}`}>
                    {topic.traffic}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Products for active topic */}
      {!loading && !error && activeTopic && (
        <div>
          {products.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-400">
              No products found for <span className="font-semibold text-slate-600">"{activeTopic}"</span> — try another trend.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      )}

      {loading && <ProductGridSkeleton count={4} className="grid grid-cols-2 sm:grid-cols-4 gap-4" />}

      {data?.fetchedAt && (
        <p className="text-[11px] text-slate-500 text-right">
          Updated {new Date(data.fetchedAt).toLocaleTimeString()}
        </p>
      )}
    </section>
  );
};
