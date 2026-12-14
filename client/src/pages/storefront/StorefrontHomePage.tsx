import React, { useCallback, useEffect, useState } from 'react';
import { StoreHeader } from '../../components/storefront/StoreHeader.js';
import { StoreFooter } from '../../components/storefront/StoreFooter.js';
import { HomeIntroBanner } from '../../components/storefront/HomeIntroBanner.js';
import { HomeCategoryTiles } from '../../components/storefront/HomeCategoryTiles.js';
import { HomeCategoryOption } from '../../components/storefront/HomeCategoryBar.js';
import { ProductCard, ProductItem } from '../../components/storefront/ProductCard.js';
import { SectionHeader } from '../../components/storefront/SectionHeader.js';
import { FloatingActions } from '../../components/storefront/FloatingActions.js';
import { ProductGridSkeleton } from '../../components/common/ProductGridSkeleton.js';
import { EmptyState } from '../../components/common/EmptyState.js';
import { ErrorState } from '../../components/common/ErrorState.js';
import { CartDrawer } from '../../components/storefront/CartDrawer.js';
import { catalogService } from '../../services/catalogService.js';
import { useStorefrontLayout } from '../../components/layout/StorefrontLayout.js';
import { useStorefrontMeta } from '../../hooks/useStorefrontMeta.js';

const HOME_LIMIT = 10;
const HOME_GRID = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4';

export const StorefrontHomePage: React.FC = () => {
  const { isInsideStorefrontLayout } = useStorefrontLayout();
  const { data: storeMeta, error: metaError, retry: retryMeta, isFetching: metaRefreshing } = useStorefrontMeta();
  const homeCategories: HomeCategoryOption[] = [
    { label: 'All', id: '' },
    ...(storeMeta?.categories || [])
      .filter((category) => !!category.id)
      .map((category) => ({ label: category.name, id: category.id as string })),
  ];
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [totalAvailable, setTotalAvailable] = useState<number>(0);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');

  const loadProducts = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError('');
    try {
      const data = await catalogService.getStorefrontProducts(
        { category: selectedCategory || undefined, limit: HOME_LIMIT },
        forceRefresh
      );
      const items = data.items || [];
      setProducts(items);
      setTotalAvailable(data.total || items.length);
    } catch (err) {
      console.error('Failed to load storefront products', err);
      setError('Unable to load products right now.');
    } finally {
      setLoading(false);
    }
  }, [selectedCategory]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const activeCategoryLabel =
    selectedCategory
      ? homeCategories.find((c) => c.id === selectedCategory)?.label || 'All products'
      : 'All products';
  const shopAllLink = selectedCategory ? `/shop?category=${encodeURIComponent(selectedCategory)}` : '/shop';

  const content = (
    <main className="flex-1 bg-surface">
      <HomeIntroBanner />

      <HomeCategoryTiles
        categories={homeCategories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
      />

      <section aria-label="Products" className="max-w-7xl mx-auto px-3 sm:px-6 pb-10 space-y-3">
        <SectionHeader title={activeCategoryLabel} seeAllTo={shopAllLink} seeAllLabel="See all" />

        {metaError && (
          <ErrorState
            variant="banner"
            title="Categories unavailable"
            message="Some category shortcuts may be missing. You can still browse all products."
            onRetry={retryMeta}
            isRetrying={metaRefreshing}
          />
        )}

        {error ? (
          <ErrorState variant="card" title="Catalog unavailable" message={error} onRetry={() => loadProducts(true)} isRetrying={loading} />
        ) : loading ? (
          <ProductGridSkeleton count={HOME_LIMIT} className={HOME_GRID} />
        ) : products.length === 0 ? (
          <EmptyState
            title="No products here yet"
            description="Try another category to see more items."
            actionText="Show all"
            onAction={() => setSelectedCategory('')}
          />
        ) : (
          <div className={HOME_GRID}>
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </main>
  );

  if (isInsideStorefrontLayout) {
    return content;
  }

  return (
    <div data-theme="dropship" className="min-h-screen bg-surface flex flex-col text-body-strong">
      <StoreHeader />
      {content}
      <StoreFooter />
      <CartDrawer />
      <FloatingActions />
    </div>
  );
};
