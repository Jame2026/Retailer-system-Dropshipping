import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ProductItem } from '../components/storefront/ProductCard.js';
import { catalogService } from '../services/catalogService.js';
import { useStorefrontMeta } from './useStorefrontMeta.js';
import { queryKeys } from '../query/queryKeys.js';
import { parseStorefrontQueryParams, STOREFRONT_SORT_OPTIONS, StorefrontSortOption } from '../utils/storefrontQueryParams.js';

export function useStorefrontCatalog() {
  const [searchParams, setSearchParams] = useSearchParams();

  const { category: categoryParam, search: searchParam, tag: tagParam, sortBy: sortParam, maxPrice: maxPriceParam, page: pageParam, pageSize } = parseStorefrontQueryParams(searchParams);

  const [maxPriceSlider, setMaxPriceSlider] = useState<number>(maxPriceParam);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    setMaxPriceSlider(maxPriceParam);
  }, [maxPriceParam]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (maxPriceSlider === maxPriceParam) return;
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (maxPriceSlider < 300) next.set('maxPrice', String(maxPriceSlider));
        else next.delete('maxPrice');
        next.delete('page');
        return next;
      }, { replace: true });
    }, 350);
    return () => clearTimeout(timer);
  }, [maxPriceSlider, maxPriceParam, setSearchParams]);

  const productParams = {
    category: categoryParam || undefined,
    tag: tagParam || undefined,
    search: searchParam || undefined,
    maxPrice: maxPriceParam < 300 ? maxPriceParam : undefined,
    sortBy: sortParam,
    page: pageParam,
    limit: pageSize,
  };

  const { data: meta = { categories: [], brands: [], totalProducts: 0 }, isLoading: metaLoading, isFetching: metaRefreshing, error: metaQueryError, retry: retryMeta } = useStorefrontMeta();

  const forceRefreshRef = useRef(false);

  const productsQuery = useQuery({
    queryKey: queryKeys.catalog.storefrontProducts(productParams as Record<string, unknown>),
    queryFn: () => {
      const forceRefresh = forceRefreshRef.current;
      forceRefreshRef.current = false;
      return catalogService.getStorefrontProducts(productParams, forceRefresh);
    },
  });

  const products = productsQuery.data?.items || [];
  const totalCount = productsQuery.data?.total || products.length;
  const totalPages = productsQuery.data?.totalPages || Math.ceil(totalCount / pageSize) || 1;
  const loading = productsQuery.isLoading;
  const isRefreshing = productsQuery.isFetching && !productsQuery.isLoading;
  const error = (productsQuery.error as Error | null)?.message ?? null;

  const fetchProducts = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) forceRefreshRef.current = true;
    await productsQuery.refetch();
  }, [productsQuery.refetch]);

  const updateParams = (mutate: (next: URLSearchParams) => void, resetPage = true) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      mutate(next);
      if (resetPage) next.delete('page');
      return next;
    });
  };

  return {
    selectedCategory: categoryParam,
    searchQuery: searchParam,
    activeTag: tagParam,
    sortBy: sortParam,
    maxPriceSlider,
    activeMaxPrice: maxPriceParam,
    page: pageParam,
    pageSize,
    totalPages,
    totalCount,
    viewMode,
    products,
    meta,
    metaLoading,
    metaRefreshing,
    metaError: (metaQueryError as Error | null)?.message ?? null,
    retryMeta,
    loading,
    isRefreshing,
    error,
    setViewMode,
    setMaxPriceSlider,
    fetchProducts,
    selectCategory: (cat: string) => updateParams((next) => {
      if (cat) next.set('category', cat);
      else next.delete('category');
    }),
    setMaxPriceImmediate: (price: number) => {
      const safePrice = Math.max(10, Math.min(300, Math.round(price / 5) * 5));
      setMaxPriceSlider(safePrice);
      updateParams((next) => {
        if (safePrice < 300) next.set('maxPrice', String(safePrice));
        else next.delete('maxPrice');
      });
    },
    setSortBy: (sort: string) => updateParams((next) => {
      const safeSort = STOREFRONT_SORT_OPTIONS.includes(sort as StorefrontSortOption) ? sort : 'featured';
      if (safeSort !== 'featured') next.set('sortBy', safeSort);
      else next.delete('sortBy');
    }),
    clearSearch: () => updateParams((next) => next.delete('search')),
    clearTag: () => updateParams((next) => next.delete('tag')),
    setPage: (p: number) => updateParams((next) => {
      const safePage = Number.isSafeInteger(p) ? Math.max(1, p) : 1;
      if (safePage > 1) next.set('page', String(safePage));
      else next.delete('page');
    }, false),
    setPageSize: (size: number) => updateParams((next) => {
      const safeSize = [12, 24, 48].includes(size) ? size : 12;
      if (safeSize !== 12) next.set('limit', String(safeSize));
      else next.delete('limit');
    }, true),
    resetFilters: () => {
      setMaxPriceSlider(300);
      setSearchParams({});
    },
  };
}
