import { PageContainer } from "../components/layout/PageContainer";
import { sourcingService } from "../services/sourcingService";
import { useNotification } from "../context/NotificationContext";
import { useCatalogPagination } from "../hooks/useCatalogPagination";
import { SearchFilterBar } from "../components/common/SearchFilterBar";
import { CategoryPills } from "../components/common/CategoryPills";
import { CatalogCountBanner } from "../components/modules/catalog/CatalogCountBanner";
import { CjProductGridSection } from "../components/modules/catalog/CjProductGridSection";
import { CjProductDetailDialog } from "../components/modules/catalog/CjProductDetailDialog";
import { Pagination } from "../components/common/Pagination";
import { CjCategory, CjProductListItem, CjProductDetail } from "../types/catalog.types";
import { CheckCircle } from "lucide-solid";
import { createSignal, createEffect, ParentComponent, onCleanup } from "solid-js";
export const CjProductsPage: ParentComponent = () => {
  const {
    showToast
  } = useNotification();
  const [products, setProducts] = createSignal<CjProductListItem[]>([]);
  const [categories, setCategories] = createSignal<CjCategory[]>([]);
  const [loading, setLoading] = createSignal(true);
  const [isRefreshing, setIsRefreshing] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    setTotalPages,
    totalCount,
    setTotalCount,
    searchQuery,
    setSearchQuery,
    debouncedSearch,
    selectedCategory,
    handleCategorySelect,
    handleSearchSubmit,
    resetFilters
  } = useCatalogPagination({
    initialPageSize: 16
  });
  const [selectedDetail, setSelectedDetail] = createSignal<CjProductDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = createSignal(false);
  const [detailModalOpen, setDetailModalOpen] = createSignal(false);
  createEffect(() => {
    let isMounted = true;
    sourcingService.getCjCategories().then(cats => {
      if (isMounted && cats?.length) setCategories(cats);
    }).catch(e => console.warn('Using fallback categories:', e));
    onCleanup(() => {
      isMounted = false;
    });
    return;
  });
  const fetchProducts = async (forceRefresh = false) => {
    try {
      if (products().length === 0) setLoading(true);else setIsRefreshing(true);
      setError(null);
      const data = await sourcingService.listCjProducts({
        keyword: debouncedSearch() || undefined,
        categoryId: selectedCategory() || undefined,
        page: page(),
        pageSize: pageSize()
      }, forceRefresh);
      if (data?.items?.length) {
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
      if (err?.name === 'CanceledError' || err?.message === 'canceled' || err?.code === 'ERR_CANCELED' || err?.isCanceled) {
        return;
      }
      const msg = err?.message?.includes('timeout') ? 'CJ Dropshipping catalog is synchronizing. Please click Retry below.' : err?.message || 'Unable to connect to CJ API. Showing cached products.';
      setError(msg);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };
  createEffect(() => {
    fetchProducts();
  });
  const handleOpenDetail = async (pid: string) => {
    try {
      setDetailModalOpen(true);
      setLoadingDetail(true);
      setSelectedDetail(null);
      const detail = await sourcingService.getProductDetails(pid);
      setSelectedDetail(detail);
    } catch (err: any) {
      showToast('error', 'Query Failed', err.message);
      setDetailModalOpen(false);
    } finally {
      setLoadingDetail(false);
    }
  };
  return <PageContainer title="CJ Products" subtitle="Browse and explore all live products directly from CJ Dropshipping" action={<span class="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
          <CheckCircle class="w-3.5 h-3.5 text-emerald-600" />
          All Products Live in Store
        </span>}>
      <div class="space-y-3">
        <SearchFilterBar value={searchQuery()} onChange={setSearchQuery} onSubmit={handleSearchSubmit} onClear={() => setSearchQuery('')} placeholder="Search products by title, SKU, or keyword..." pageSize={pageSize()} pageSizeOptions={[16, 24, 48]} onPageSizeChange={setPageSize} selectedCategory={selectedCategory()} categories={categories()} onCategoryChange={handleCategorySelect} />

        <CategoryPills categories={categories()} selectedCategory={selectedCategory()} onSelectCategory={handleCategorySelect} />
      </div>

      <CatalogCountBanner totalCount={totalCount()} page={page()} pageSize={pageSize()} totalPages={totalPages()} />

      <CjProductGridSection products={products()} loading={loading()} isRefreshing={isRefreshing()} error={error()} pageSize={pageSize()} onOpenDetail={handleOpenDetail} onRetry={() => fetchProducts(true)} onResetFilters={resetFilters} />

      <Pagination page={page()} totalPages={totalPages()} onPageChange={setPage} totalCount={totalCount()} pageSize={pageSize()} />

      <CjProductDetailDialog isOpen={detailModalOpen()} onClose={() => setDetailModalOpen(false)} productDetail={selectedDetail()} isLoading={loadingDetail()} />
    </PageContainer>;
};
