import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ProductItem } from '../components/storefront/ProductCard.js';
import { catalogService, StorefrontMeta } from '../services/catalogService.js';
import { queryKeys } from '../query/queryKeys.js';

export function useStorefrontCatalog() {
  const [searchParams, setSearchParams] = useSearchParams();

  const categoryParam = searchParams.get('category') || '';
  const searchParam = searchParams.get('search') || '';
  const tagParam = searchParams.get('tag') || '';
  const sortParam = searchParams.get('sortBy') || 'featured';
  const maxPriceParam = Number(searchParams.get('maxPrice')) || 300;
  const pageParam = Math.max(1, Number(searchParams.get('page')) || 1);
  const parsedLimit = Number(searchParams.get('limit'));
  const pageSize = [12, 24, 48].includes(parsedLimit) ? parsedLimit : 12;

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

  const { data: meta = { categories: [], brands: [], totalProducts: 0 }, isLoading: metaLoading } = useQuery<StorefrontMeta>({
    queryKey: queryKeys.catalog.storefrontMeta,
    queryFn: () => catalogService.getStorefrontMeta(),
    staleTime: 5 * 60_000,
  });

  const productsQuery = useQuery({
    queryKey: queryKeys.catalog.storefrontProducts(productParams as Record<string, unknown>),
    queryFn: () => catalogService.getStorefrontProducts(productParams),
  });

  const products = productsQuery.data?.items || [];
  const totalCount = productsQuery.data?.total || products.length;
  const totalPages = productsQuery.data?.totalPages || Math.ceil(totalCount / pageSize) || 1;
  const loading = productsQuery.isLoading;
  const isRefreshing = productsQuery.isFetching && !productsQuery.isLoading;
  const error = (productsQuery.error as Error | null)?.message ?? null;

  const fetchProducts = useCallback(async (_forceRefresh = false) => {
    await productsQuery.refetch();
  }, [productsQuery]);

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
      setMaxPriceSlider(price);
      updateParams((next) => {
        if (price < 300) next.set('maxPrice', String(price));
        else next.delete('maxPrice');
      });
    },
    setSortBy: (sort: string) => updateParams((next) => {
      if (sort && sort !== 'featured') next.set('sortBy', sort);
      else next.delete('sortBy');
    }),
    clearSearch: () => updateParams((next) => next.delete('search')),
    clearTag: () => updateParams((next) => next.delete('tag')),
    setPage: (p: number) => updateParams((next) => {
      if (p > 1) next.set('page', String(p));
      else next.delete('page');
    }, false),
    setPageSize: (size: number) => updateParams((next) => {
      if (size !== 12) next.set('limit', String(size));
      else next.delete('limit');
    }, true),
    resetFilters: () => {
      setMaxPriceSlider(300);
      setSearchParams({});
    },
  };
}