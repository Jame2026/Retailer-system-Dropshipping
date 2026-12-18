import React, { useState, useEffect, useRef, useCallback } from 'react';
import { NavLink } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { TrendHero } from '../../components/storefront/home/TrendHero.js';
import { TrendTrustStrip } from '../../components/storefront/home/TrendTrustStrip.js';
import { TrendCollection } from '../../components/storefront/home/TrendCollection.js';
import { HomeCategoryBar, HomeCategoryOption } from '../../components/storefront/HomeCategoryBar.js';
import { ProductCard, ProductItem } from '../../components/storefront/ProductCard.js';
import { ProductGridSkeleton } from '../../components/common/ProductGridSkeleton.js';
import { EmptyState } from '../../components/common/EmptyState.js';
import { ErrorState } from '../../components/common/ErrorState.js';
import { catalogService } from '../../services/catalogService.js';
import { useStorefrontMeta } from '../../hooks/useStorefrontMeta.js';
import { useEuropeTrending } from '../../hooks/useEuropeTrending.js';

export const StorefrontHomePage: React.FC = () => {
  const { data: storeMeta, error: metaError, retry: retryMeta, isFetching: metaRefreshing } = useStorefrontMeta();
  const homeCategories: HomeCategoryOption[] = [
    { label: 'All', id: '' },
    ...(storeMeta?.categories || []).filter((category) => !!category.id).map((category) => ({ label: category.name, id: category.id as string })),
  ];
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [totalAvailable, setTotalAvailable] = useState<number>(0);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const trending = useEuropeTrending();
  const trendingSectionRef = useRef<HTMLElement>(null);

  const loadProducts = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError('');
    try {
      const data = await catalogService.getStorefrontProducts(
        { category: selectedCategory || undefined, maxPrice, limit: 8 },
        forceRefresh
      );
      const items = data.items || [];
      setProducts(items);
      setTotalAvailable(data.total || items.length);
    } catch (err) {
      console.error('Failed to load storefront products', err);
      setError('Unable to load featured products right now.');
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, maxPrice]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const scrollToTrending = () => {
    trendingSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const activeCategoryLabel =
    selectedCategory
      ? homeCategories.find((c) => c.id === selectedCategory)?.label || 'Featured Products'
      : 'Featured Products';

  const shopParams = new URLSearchParams();
  if (selectedCategory) shopParams.set('category', selectedCategory);
  if (maxPrice !== undefined) shopParams.set('maxPrice', String(maxPrice));
  const shopAllLink = shopParams.toString() ? `/shop?${shopParams.toString()}` : '/shop';

  const content = (
    <main className="flex-1 bg-white">
      <TrendHero
        topItems={trending.data?.items.slice(0, 3) ?? []}
        loading={trending.isPending}
        onShopTrending={scrollToTrending}
      />

      <TrendTrustStrip />

      <TrendCollection
        ref={trendingSectionRef}
        data={trending.data}
        loading={trending.isPending}
        error={trending.isError}
        retrying={trending.isFetching}
        onRetry={() => { void trending.refetch(); }}
      />

      <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-10 2xl:px-14 py-12 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{activeCategoryLabel}</h2>
            {!loading && totalAvailable > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-primary-tint text-primary-dark text-xs font-semibold">
                {totalAvailable} {totalAvailable === 1 ? 'item' : 'items'}
              </span>
            )}
          </div>

          <NavLink
            to={shopAllLink}
            className="px-4 py-1.5 rounded-lg border border-primary text-primary-dark hover:bg-primary hover:text-on-primary text-xs font-semibold transition-colors inline-flex items-center gap-1.5 shrink-0"
          >
            View All <ArrowRight className="w-3.5 h-3.5" />
          </NavLink>
        </div>

        {metaError && (
          <ErrorState
            variant="banner"
            title="Category data unavailable"
            message="Some category shortcuts may be missing. You can still browse all products."
            onRetry={retryMeta}
            isRetrying={metaRefreshing}
          />
        )}

        <HomeCategoryBar
          categories={homeCategories}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          maxPrice={maxPrice}
          onSelectMaxPrice={setMaxPrice}
        />

        {error ? (
          <ErrorState variant="card" title="Catalog unavailable" message={error} onRetry={() => loadProducts(true)} isRetrying={loading} />
        ) : loading ? (
          <ProductGridSkeleton count={8} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5" />
        ) : products.length === 0 ? (
          <EmptyState
            title="No matching products"
            description="Try another category or price range to see more items."
            actionText="Reset Filters"
            onAction={() => { setSelectedCategory(''); setMaxPrice(undefined); }}
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {!loading && !error && products.length > 0 && totalAvailable > products.length && (
          <div className="flex justify-center pt-2">
            <NavLink
              to={shopAllLink}
              className="px-6 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-sm font-semibold shadow-sm transition-colors inline-flex items-center gap-2"
            >
              Browse All {totalAvailable} Products <ArrowRight className="w-4 h-4" />
            </NavLink>
          </div>
        )}
      </div>
    </main>
  );

  return content;
};
