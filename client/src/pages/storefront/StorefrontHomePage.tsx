import React, { useState, useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { StoreHeader } from '../../components/storefront/StoreHeader.js';
import { StoreFooter } from '../../components/storefront/StoreFooter.js';
import { HeroBanner } from '../../components/storefront/HeroBanner.js';
import { HomeTrustBar } from '../../components/storefront/HomeTrustBar.js';
import { HomeCategoryBar, HOME_CATEGORIES } from '../../components/storefront/HomeCategoryBar.js';
import { ProductCard, ProductItem } from '../../components/storefront/ProductCard.js';
import { ProductGridSkeleton } from '../../components/common/ProductGridSkeleton.js';
import { EmptyState } from '../../components/common/EmptyState.js';
import { CartDrawer } from '../../components/storefront/CartDrawer.js';
import { TrendingSection } from '../../components/storefront/TrendingSection.js';
import { catalogService } from '../../services/catalogService.js';
import { useStorefrontLayout } from '../../components/layout/StorefrontLayout.js';
import { FloatingActions } from '../../components/storefront/FloatingActions.js';

export const StorefrontHomePage: React.FC = () => {
  const { isInsideStorefrontLayout } = useStorefrontLayout();
  const [heroProducts, setHeroProducts] = useState<ProductItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [totalAvailable, setTotalAvailable] = useState<number>(0);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState<boolean>(true);
  const productsSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    catalogService
      .getStorefrontProducts({
        category: selectedCategory || undefined,
        maxPrice,
        limit: 8,
      })
      .then((data) => {
        if (!isMounted) return;
        const items = data.items || [];
        setProducts(items);
        setTotalAvailable(data.total || items.length);
        if (!selectedCategory && !maxPrice && items.length > 0) {
          setHeroProducts(items.slice(0, 3));
        }
      })
      .catch((err) => {
        console.error('Failed to load storefront products', err);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedCategory, maxPrice]);

  const activeCategoryLabel =
    HOME_CATEGORIES.find((c) => c.id === selectedCategory)?.label || 'Featured Collection';

  const shopAllLink = selectedCategory
    ? `/shop?category=${encodeURIComponent(selectedCategory)}`
    : '/shop';

  const scrollToProducts = () => {
    productsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const content = (
    <main className="flex-1 bg-[#F8FAFC]">
      <HeroBanner featuredProducts={heroProducts} onExploreDeals={scrollToProducts} />

      <HomeTrustBar />

      <div ref={productsSectionRef} className="max-w-[1440px] mx-auto px-4 sm:px-8 py-10 space-y-6">
        <HomeCategoryBar
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          maxPrice={maxPrice}
          onSelectMaxPrice={setMaxPrice}
        />

        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            {selectedCategory ? activeCategoryLabel : 'Featured Products'}
          </h2>

          <NavLink
            to={shopAllLink}
            className="px-4 py-2 rounded-lg bg-white border border-slate-300 hover:border-blue-600 hover:text-blue-700 text-slate-900 text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0"
          >
            <span>View All{totalAvailable > 0 ? ` (${totalAvailable.toLocaleString()})` : ''}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </NavLink>
        </div>

        {loading ? (
          <ProductGridSkeleton count={8} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6" />
        ) : products.length === 0 ? (
          <EmptyState
            title="No matching products"
            description="Try selecting another category or clearing the price limit."
            actionText="Show All Products"
            onAction={() => {
              setSelectedCategory('');
              setMaxPrice(undefined);
            }}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {!loading && products.length > 0 && (
          <div className="pt-4 flex justify-center">
            <NavLink
              to={shopAllLink}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0E8478] hover:bg-[#0a6b61] text-white text-xs font-semibold uppercase tracking-wider transition-colors"
            >
              <span>Shop All Products</span>
              <ArrowRight className="w-4 h-4" />
            </NavLink>
          </div>
        )}

        <div className="border-t border-slate-200 pt-8">
          <TrendingSection />
        </div>
      </div>
    </main>
  );

  if (isInsideStorefrontLayout) {
    return content;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-['Plus_Jakarta_Sans',sans-serif] text-slate-900">
      <StoreHeader />
      {content}
      <StoreFooter />
      <CartDrawer />
      <FloatingActions />
    </div>
  );
};
