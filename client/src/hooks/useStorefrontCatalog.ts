import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ProductItem } from '../components/storefront/ProductCard.js';
import { catalogService, StorefrontMeta } from '../services/catalogService.js';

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
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(0);

  const [products, setProducts] = useState<ProductItem[]>([]);
  const hasProductsRef = useRef(false);
  hasProductsRef.current = products.length > 0;
  const [meta, setMeta] = useState<StorefrontMeta>({ categories: [], brands: [], totalProducts: 0 });
  const [loading, setLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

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

  useEffect(() => {
    let mounted = true;
    catalogService
      .getStorefrontMeta()
      .then((data) => { if (mounted) setMeta(data); })
      .catch((err) => console.error('Failed to load catalog metadata', err));
    return () => { mounted = false; };
  }, []);

  const fetchProducts = useCallback(async (forceRefresh = false) => {
    try {
      if (!hasProductsRef.current) setLoading(true);
      else setIsRefreshing(true);
      setError(null);

      const data = await catalogService.getStorefrontProducts({
        category: categoryParam || undefined,
        tag: tagParam || undefined,
        search: searchParam || undefined,
        maxPrice: maxPriceParam < 300 ? maxPriceParam : undefined,
        sortBy: sortParam,
        page: pageParam,
        limit: pageSize,
      }, forceRefresh);

      const items = data?.items || [];
      setProducts(items);
      const total = data?.total || items.length;
      setTotalCount(total);
      setTotalPages(data?.totalPages || Math.ceil(total / pageSize) || 1);
    } catch (err: any) {
      if (err.name === 'CanceledError' || err.message === 'canceled') return;
      console.error('Failed to fetch storefront products', err);
      setError(err?.message || 'Failed to load live products from server.');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [categoryParam, tagParam, searchParam, maxPriceParam, sortParam, pageParam, pageSize]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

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
