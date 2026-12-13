import React, { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { StoreHeader } from '../../components/storefront/StoreHeader.js';
import { StoreFooter } from '../../components/storefront/StoreFooter.js';
import { CategorySidebar } from '../../components/storefront/CategorySidebar.js';
import { CartDrawer } from '../../components/storefront/CartDrawer.js';
import { ErrorState } from '../../components/common/ErrorState.js';
import { Pagination } from '../../components/common/Pagination.js';
import { CatalogToolbar } from '../../components/storefront/CatalogToolbar.js';
import { CatalogBreadcrumbBar } from '../../components/storefront/CatalogBreadcrumbBar.js';
import { CatalogActiveFilters } from '../../components/storefront/CatalogActiveFilters.js';
import { CatalogProductSection } from '../../components/storefront/CatalogProductSection.js';
import { TrendingSection } from '../../components/storefront/TrendingSection.js';
import { FloatingActions } from '../../components/storefront/FloatingActions.js';
import { useStorefrontLayout } from '../../components/layout/StorefrontLayout.js';
import { useStorefrontCatalog } from '../../hooks/useStorefrontCatalog.js';

export const StorefrontCatalogPage: React.FC = () => {
  const { isInsideStorefrontLayout } = useStorefrontLayout();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const {
    selectedCategory, searchQuery, activeTag, sortBy, maxPriceSlider, activeMaxPrice,
    page, pageSize, totalPages, totalCount, viewMode, products, meta, metaLoading, metaRefreshing, metaError, retryMeta, loading, isRefreshing, error,
    setViewMode, setMaxPriceSlider, fetchProducts, selectCategory, setMaxPriceImmediate,
    setSortBy, clearSearch, clearTag, setPage, setPageSize, resetFilters,
  } = useStorefrontCatalog();

  const content = (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CatalogBreadcrumbBar
          categoryOrTag={selectedCategory || activeTag}
          searchQuery={searchQuery}
          categoriesList={meta.categories}
          isRefreshing={isRefreshing}
        />
        <button
          type="button"
          onClick={() => setMobileFiltersOpen((v) => !v)}
          aria-expanded={mobileFiltersOpen}
          aria-controls="catalog-mobile-filters"
          className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-slate-200 hover:border-primary text-xs font-semibold text-slate-700"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-primary-dark" />
          {mobileFiltersOpen ? 'Hide Filters' : 'Filters'}
        </button>
      </div>

      {metaError && (
        <ErrorState
          variant="banner"
          title="Category data unavailable"
          message={`Showing available products without updated category links. ${metaError}`}
          onRetry={retryMeta}
          isRetrying={metaRefreshing}
        />
      )}

      <div className="flex flex-col lg:flex-row items-start gap-7">
        <div id="catalog-mobile-filters" className={`${mobileFiltersOpen ? 'block' : 'hidden'} lg:block w-full lg:w-60 shrink-0`}>
          <CategorySidebar
            selectedCategory={selectedCategory}
            onSelectCategory={(cat) => { selectCategory(cat); setMobileFiltersOpen(false); }}
            maxPrice={maxPriceSlider}
            onChangeMaxPrice={setMaxPriceSlider}
            onSelectMaxPricePreset={setMaxPriceImmediate}
            onResetFilters={resetFilters}
            categoriesList={meta.categories}
            loading={metaLoading}
          />
        </div>

        <div className="flex-1 w-full space-y-5">
          <CatalogToolbar
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            totalCount={totalCount}
            displayedCount={loading ? undefined : products.length}
            page={page}
            pageSize={pageSize}
            onPageSizeChange={setPageSize}
            sortBy={sortBy}
            onSortByChange={setSortBy}
          />

          <CatalogActiveFilters
            selectedCategory={selectedCategory}
            searchQuery={searchQuery}
            activeTag={activeTag}
            maxPrice={activeMaxPrice}
            sortBy={sortBy}
            categoriesList={meta.categories}
            onClearCategory={() => selectCategory('')}
            onClearSearch={clearSearch}
            onClearTag={clearTag}
            onClearMaxPrice={() => setMaxPriceImmediate(300)}
            onClearSort={() => setSortBy('featured')}
            onResetAll={resetFilters}
          />

          {error && products.length > 0 && (
            <ErrorState
              variant="banner"
              title="Sync Warning"
              message={`Showing cached product data. ${error}`}
              onRetry={() => fetchProducts(true)}
            />
          )}

          <CatalogProductSection
            loading={loading}
            isRefreshing={isRefreshing}
            error={error}
            products={products}
            viewMode={viewMode}
            pageSize={pageSize}
            onRetry={() => fetchProducts(true)}
            onResetFilters={resetFilters}
          />

          {activeTag === 'Trending' && !loading && (
            <div className="border-t border-slate-200 pt-8">
              <TrendingSection />
            </div>
          )}

          {!loading && products.length > 0 && totalCount > 0 && (
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              totalCount={totalCount}
              pageSize={pageSize}
              pageSizeOptions={[12, 24, 48]}
              onPageSizeChange={setPageSize}
              className="bg-white p-4 rounded-box border border-base-300 shadow-card"
            />
          )}
        </div>
      </div>
    </main>
  );

  if (isInsideStorefrontLayout) {
    return content;
  }

  return (
    <div data-theme="dropship" className="min-h-screen bg-base-200 flex flex-col font-['Plus_Jakarta_Sans',sans-serif] text-slate-900">
      <StoreHeader />
      {content}
      <StoreFooter />
      <CartDrawer />
      <FloatingActions />
    </div>
  );
};
