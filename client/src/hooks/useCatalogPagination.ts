import { createEffect, createSignal, onCleanup, type Setter } from 'solid-js';
export interface UseCatalogPaginationOptions {
  initialPage?: number;
  initialPageSize?: number;
  initialCategory?: string;
  initialSearch?: string;
  debounceMs?: number;
}
export interface UseCatalogPaginationResult {
  page: () => number;
  setPage: Setter<number>;
  pageSize: () => number;
  setPageSize: Setter<number>;
  totalPages: () => number;
  setTotalPages: Setter<number>;
  totalCount: () => number;
  setTotalCount: Setter<number>;
  searchQuery: () => string;
  setSearchQuery: Setter<string>;
  debouncedSearch: () => string;
  selectedCategory: () => string;
  setSelectedCategory: Setter<string>;
  handleCategorySelect: (catId: string) => void;
  handleSearchSubmit: (e?: Event) => void;
  resetFilters: () => void;
  handlePageJump: (targetPage: number) => void;
}
export function useCatalogPagination({
  initialPage = 1,
  initialPageSize = 16,
  initialCategory = '',
  initialSearch = '',
  debounceMs = 350
}: UseCatalogPaginationOptions = {}): UseCatalogPaginationResult {
  const [page, setPage] = createSignal(initialPage);
  const [pageSize, setPageSize] = createSignal(initialPageSize);
  const [totalPages, setTotalPages] = createSignal(1);
  const [totalCount, setTotalCount] = createSignal(0);
  const [searchQuery, setSearchQuery] = createSignal(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = createSignal(initialSearch);
  const [selectedCategory, setSelectedCategory] = createSignal(initialCategory);
  createEffect(() => {
    const query = searchQuery().trim();
    const timer = setTimeout(() => {
      setDebouncedSearch(query);
      setPage(1);
    }, debounceMs);
    onCleanup(() => clearTimeout(timer));
  });
  const handleCategorySelect = (catId: string) => {
    setSelectedCategory(catId);
    setPage(1);
  };
  const handleSearchSubmit = (e?: Event) => {
    if (e) e.preventDefault();
    setPage(1);
  };
  const resetFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setSelectedCategory('');
    setPage(1);
  };
  const handlePageJump = (targetPage: number) => {
    if (targetPage >= 1 && targetPage <= totalPages()) {
      setPage(targetPage);
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    }
  };
  return {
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
    setSelectedCategory,
    handleCategorySelect,
    handleSearchSubmit,
    resetFilters,
    handlePageJump
  };
}
