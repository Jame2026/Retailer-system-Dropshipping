export const STOREFRONT_SORT_OPTIONS = ['featured', 'price-asc', 'price-desc', 'newest'] as const;
export type StorefrontSortOption = typeof STOREFRONT_SORT_OPTIONS[number];

export interface ParsedStorefrontQuery {
  category: string;
  search: string;
  tag: string;
  sortBy: StorefrontSortOption;
  maxPrice: number;
  page: number;
  pageSize: 12 | 24 | 48;
}

export function parseStorefrontQueryParams(params: URLSearchParams): ParsedStorefrontQuery {
  const rawSort = params.get('sortBy') || 'featured';
  const rawPage = Number(params.get('page'));
  const rawLimit = Number(params.get('limit'));
  const rawMaxPrice = params.has('maxPrice') ? Number(params.get('maxPrice')) : 300;
  const sortBy = STOREFRONT_SORT_OPTIONS.includes(rawSort as StorefrontSortOption)
    ? rawSort as StorefrontSortOption : 'featured';

  return {
    category: params.get('category')?.trim() || '',
    search: params.get('search')?.trim() || '',
    tag: params.get('tag')?.trim() || '',
    sortBy,
    maxPrice: Number.isFinite(rawMaxPrice) && rawMaxPrice >= 10 && rawMaxPrice <= 300 ? rawMaxPrice : 300,
    page: Number.isSafeInteger(rawPage) && rawPage >= 1 ? rawPage : 1,
    pageSize: rawLimit === 24 || rawLimit === 48 ? rawLimit : 12,
  };
}
