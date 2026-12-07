import React, { useState, useEffect, useCallback, useRef } from 'react';
import { PageContainer } from '../components/layout/PageContainer.js';
import { sourcingService } from '../services/sourcingService.js';
import { useNotification } from '../context/NotificationContext.js';
import { useCatalogPagination } from '../hooks/useCatalogPagination.js';
import { SearchFilterBar } from '../components/common/SearchFilterBar.js';
import { CategoryPills } from '../components/common/CategoryPills.js';
import { CjStatusBar } from '../components/modules/catalog/CjStatusBar.js';
import { CatalogCountBanner } from '../components/modules/catalog/CatalogCountBanner.js';
import { CjProductGridSection } from '../components/modules/catalog/CjProductGridSection.js';
import { CjProductDetailDialog } from '../components/modules/catalog/CjProductDetailDialog.js';
import { Pagination } from '../components/common/Pagination.js';
import { Button } from '../components/common/Button.js';
import { CjAccountInfo, CjCategory, CjProductListItem, CjProductDetail } from '../types/catalog.types.js';
import { RefreshCw } from 'lucide-react';

export const CjProductsPage: React.FC = () => {
  const { showToast } = useNotification();
  const [products, setProducts] = useState<CjProductListItem[]>([]);
  const [categories, setCategories] = useState<CjCategory[]>([]);
  const [cjAccount, setCjAccount] = useState<CjAccountInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    page, setPage, pageSize, setPageSize, totalPages, setTotalPages,
    totalCount, setTotalCount, searchQuery, setSearchQuery, debouncedSearch,
    selectedCategory, handleCategorySelect, handleSearchSubmit, resetFilters,
  } = useCatalogPagination({ initialPageSize: 16 });

  const [selectedDetail, setSelectedDetail] = useState<CjProductDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;
    sourcingService.getCjCategories().then((cats) => {
      if (isMounted && cats?.length) setCategories(cats);
    }).catch(() => {});
    sourcingService.getCjAccountInfo().then((info) => {
      if (isMounted && info) setCjAccount(info);
    }).catch(() => {});
    return () => { isMounted = false; };
  }, []);

  const reqSeqRef = useRef(0);
  const hasProductsRef = useRef(false);
  hasProductsRef.current = products.length > 0;

  const fetchProducts = useCallback(async (forceRefresh = false) => {
    const seq = ++reqSeqRef.current;
    try {
      if (!hasProductsRef.current) setLoading(true);
      else setIsRefreshing(true);
      setError(null);

      const data = await sourcingService.listCjProducts({
        keyword: debouncedSearch || undefined,
        categoryId: selectedCategory || undefined,
        page, pageSize,
      }, forceRefresh);
      if (reqSeqRef.current !== seq) return;

      if (data?.items?.length) {
        setProducts(data.items);
        const total = data.total || data.items.length;
        setTotalCount(total);
        setTotalPages(data.totalPages || Math.ceil(total / pageSize) || 1);
      } else {
        setProducts([]);
        setTotalCount(0);
        setTotalPages(1);
      }
    } catch (err: any) {
      if (reqSeqRef.current !== seq) return;
      if (err?.name === 'CanceledError' || err?.message === 'canceled' || err?.code === 'ERR_CANCELED' || err?.isCanceled) {
        return;
      }
      const msg = err?.message?.includes('timeout')
        ? 'CJ Dropshipping catalog is synchronizing. Please click Retry below.'
        : (err?.message || 'Unable to connect to CJ API. Showing cached products.');
      setError(msg);
    } finally {
      if (reqSeqRef.current === seq) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [page, selectedCategory, debouncedSearch, pageSize, setTotalCount, setTotalPages]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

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

  return (
    <PageContainer
      title="CJ Catalog"
      subtitle="Browse live products directly from CJ Dropshipping and configure custom SKU pricing rules"
      action={
        <Button variant="outline" size="sm" onClick={() => fetchProducts(true)} disabled={isRefreshing || loading}>
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing || loading ? 'animate-spin' : ''}`} />
          Sync Live Catalog
        </Button>
      }
    >
      <CjStatusBar accountInfo={cjAccount} />

      <div className="space-y-3">
        <SearchFilterBar
          value={searchQuery} onChange={setSearchQuery} onSubmit={handleSearchSubmit}
          onClear={() => setSearchQuery('')} placeholder="Search products by title, SKU, or keyword..."
          pageSize={pageSize} pageSizeOptions={[16, 24, 48]} onPageSizeChange={setPageSize}
          selectedCategory={selectedCategory} categories={categories} onCategoryChange={handleCategorySelect}
        />
        <CategoryPills categories={categories} selectedCategory={selectedCategory} onSelectCategory={handleCategorySelect} />
      </div>

      <CatalogCountBanner totalCount={totalCount} page={page} pageSize={pageSize} totalPages={totalPages} />

      <CjProductGridSection
        products={products} loading={loading} isRefreshing={isRefreshing} error={error}
        pageSize={pageSize} onOpenDetail={handleOpenDetail} onRetry={() => fetchProducts(true)} onResetFilters={resetFilters}
      />

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} totalCount={totalCount} pageSize={pageSize} pageSizeOptions={[16, 24, 48]} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />

      <CjProductDetailDialog isOpen={detailModalOpen} onClose={() => setDetailModalOpen(false)} productDetail={selectedDetail} isLoading={loadingDetail} />
    </PageContainer>
  );
};
