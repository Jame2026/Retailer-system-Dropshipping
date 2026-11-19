import { queryValue } from "../../utils/query";
import { useSearchParams } from "@solidjs/router";
import { StoreHeader } from "../../components/storefront/StoreHeader";
import { StoreFooter } from "../../components/storefront/StoreFooter";
import { CategorySidebar } from "../../components/storefront/CategorySidebar";
import { ProductItem } from "../../components/storefront/ProductCard";
import { CartDrawer } from "../../components/storefront/CartDrawer";
import { ErrorState } from "../../components/common/ErrorState";
import { Pagination } from "../../components/common/Pagination";
import { CatalogToolbar } from "../../components/storefront/CatalogToolbar";
import { CatalogBreadcrumbBar } from "../../components/storefront/CatalogBreadcrumbBar";
import { CatalogProductSection } from "../../components/storefront/CatalogProductSection";
import { catalogService, StorefrontMeta } from "../../services/catalogService";
import { useStorefrontLayout } from "../../components/layout/StorefrontLayout";
import { createSignal, createEffect, ParentComponent, onCleanup } from "solid-js";
export const StorefrontCatalogPage: ParentComponent = () => {
  const {
    isInsideStorefrontLayout
  } = useStorefrontLayout();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = queryValue(searchParams.category) || '';
  const initialSearch = queryValue(searchParams.search) || '';
  const initialTag = queryValue(searchParams.tag) || '';
  const [selectedCategory, setSelectedCategory] = createSignal<string>(initialCategory);
  const [maxPrice, setMaxPrice] = createSignal<number>(300);
  const [debouncedMaxPrice, setDebouncedMaxPrice] = createSignal<number>(300);
  const [selectedBrand, setSelectedBrand] = createSignal<string>('');
  const [sortBy, setSortBy] = createSignal<string>('featured');
  const [page, setPage] = createSignal<number>(1);
  const [pageSize, setPageSize] = createSignal<number>(12);
  const [totalPages, setTotalPages] = createSignal<number>(1);
  const [totalCount, setTotalCount] = createSignal<number>(0);
  const [viewMode, setViewMode] = createSignal<'grid' | 'list'>('grid');
  const [products, setProducts] = createSignal<ProductItem[]>([]);
  const [meta, setMeta] = createSignal<StorefrontMeta>({
    categories: [],
    brands: [],
    totalProducts: 0
  });
  const [loading, setLoading] = createSignal<boolean>(true);
  const [isRefreshing, setIsRefreshing] = createSignal<boolean>(false);
  const [error, setError] = createSignal<string | null>(null);
  createEffect(() => {
    setSelectedCategory(queryValue(searchParams.category) || '');
  });
  createEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedMaxPrice(maxPrice());
      setPage(1);
    }, 350);
    onCleanup(() => clearTimeout(timer));
    return;
  });
  createEffect(() => {
    let isMounted = true;
    catalogService.getStorefrontMeta().then(data => {
      if (isMounted) setMeta(data);
    }).catch(err => console.error('Failed to load catalog metadata', err));
    onCleanup(() => {
      isMounted = false;
    });
    return;
  });
  const fetchProducts = async (forceRefresh = false) => {
    try {
      if (products().length === 0) setLoading(true);else setIsRefreshing(true);
      setError(null);
      const search = queryValue(searchParams.search) || initialSearch;
      const tag = queryValue(searchParams.tag) || initialTag;
      const data = await catalogService.getStorefrontProducts({
        category: selectedCategory() || undefined,
        tag: tag || undefined,
        search: search || undefined,
        maxPrice: debouncedMaxPrice(),
        brand: selectedBrand() || undefined,
        sortBy: sortBy(),
        page: page(),
        limit: pageSize()
      }, forceRefresh);
      if (data?.items) {
        setProducts(data.items);
        const total = data.total || data.items.length;
        setTotalCount(total);
        setTotalPages(data.totalPages || Math.ceil(total / pageSize()) || 1);
      } else {
        setProducts([]);
        setTotalCount(0);
        setTotalPages(1);
      }
    } catch (err: any) {
      if (err.name === 'CanceledError' || err.message === 'canceled') return;
      console.error('Failed to fetch storefront products from backend', err);
      setError(err?.message || 'Failed to load live products from server.');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };
  createEffect(() => {
    fetchProducts();
  });
  const handleSelectCategory = (cat: string) => {
    setSelectedCategory(cat);
    setPage(1);
    if (cat) setSearchParams({
      category: cat
    });else setSearchParams({});
  };
  const handleResetFilters = () => {
    setSelectedCategory('');
    setMaxPrice(300);
    setDebouncedMaxPrice(300);
    setSelectedBrand('');
    setSortBy('featured');
    setPage(1);
    setSearchParams({});
  };
  const content = <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
      <CatalogBreadcrumbBar categoryOrTag={selectedCategory() || queryValue(searchParams.tag)} isRefreshing={isRefreshing()} />

      <div class="flex flex-col lg:flex-row items-start gap-8">
        <CategorySidebar selectedCategory={selectedCategory()} onSelectCategory={handleSelectCategory} maxPrice={maxPrice()} onChangeMaxPrice={setMaxPrice} selectedBrand={selectedBrand()} onSelectBrand={b => {
        setSelectedBrand(b);
        setPage(1);
      }} onResetFilters={handleResetFilters} categoriesList={meta().categories} brandsList={meta().brands} />

        <div class="flex-1 w-full space-y-6">
          <CatalogToolbar viewMode={viewMode()} onViewModeChange={setViewMode} totalCount={totalCount()} page={page()} pageSize={pageSize()} onPageSizeChange={size => {
          setPageSize(size);
          setPage(1);
        }} sortBy={sortBy()} onSortByChange={sort => {
          setSortBy(sort);
          setPage(1);
        }} />

          {error() && products().length > 0 && <ErrorState variant="banner" title="Sync Warning" message={`Showing cached product data. ${error()}`} onRetry={() => fetchProducts(true)} />}

          <CatalogProductSection loading={loading()} isRefreshing={isRefreshing()} error={error()} products={products()} viewMode={viewMode()} pageSize={pageSize()} onRetry={() => fetchProducts(true)} onResetFilters={handleResetFilters} />

          <Pagination page={page()} totalPages={totalPages()} onPageChange={setPage} totalCount={totalCount()} pageSize={pageSize()} className="bg-white p-4 rounded-2xl shadow-sm" />
        </div>
      </div>
    </main>;
  if (isInsideStorefrontLayout) {
    return content;
  }
  return <div class="min-h-screen bg-[#F8FAFC] flex flex-col font-['Plus_Jakarta_Sans',sans-serif] text-slate-900">
      <StoreHeader />
      {content}
      <StoreFooter />
      <CartDrawer />
    </div>;
};
