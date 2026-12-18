import React from 'react';
import { X } from 'lucide-react';
import { FALLBACK_CJ_CATEGORIES } from '../../config/constants.js';

export interface CatalogActiveFiltersProps {
  selectedCategory: string;
  searchQuery: string;
  activeTag: string;
  maxPrice: number;
  sortBy: string;
  categoriesList?: Array<{ name: string; count: number; id?: string }>;
  onClearCategory: () => void;
  onClearSearch: () => void;
  onClearTag: () => void;
  onClearMaxPrice: () => void;
  onClearSort: () => void;
  onResetAll: () => void;
}

const SORT_LABELS: Record<string, string> = { featured: 'Featured', 'price-asc': 'Price: Low to High', 'price-desc': 'Price: High to Low', newest: 'Newest' };

export const CatalogActiveFilters: React.FC<CatalogActiveFiltersProps> = ({
  selectedCategory, searchQuery, activeTag, maxPrice, sortBy, categoriesList,
  onClearCategory, onClearSearch, onClearTag, onClearMaxPrice, onClearSort, onResetAll,
}) => {
  const categoryName = React.useMemo(() => {
    if (!selectedCategory) return '';
    const fromMeta = categoriesList?.find(
      (c) => c.id?.toLowerCase() === selectedCategory.toLowerCase() || c.name.toLowerCase() === selectedCategory.toLowerCase()
    );
    if (fromMeta) return fromMeta.name;
    const fromConst = FALLBACK_CJ_CATEGORIES.find(
      (c) => c.categoryId.toLowerCase() === selectedCategory.toLowerCase()
    );
    return fromConst?.categoryName || selectedCategory;
  }, [selectedCategory, categoriesList]);

  const chips: Array<{ key: string; label: string; onClear: () => void }> = [];
  if (searchQuery) chips.push({ key: 'search', label: `Search: "${searchQuery}"`, onClear: onClearSearch });
  if (categoryName) chips.push({ key: 'category', label: `Category: ${categoryName}`, onClear: onClearCategory });
  if (activeTag) chips.push({ key: 'tag', label: `Collection: ${activeTag}`, onClear: onClearTag });
  if (maxPrice < 300) chips.push({ key: 'price', label: `Under $${maxPrice}`, onClear: onClearMaxPrice });
  if (sortBy && sortBy !== 'featured') chips.push({ key: 'sort', label: `Sort: ${sortBy}`, onClear: onClearSort });

  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold text-slate-500 mr-1">Active Filters:</span>
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.onClear}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-tint border border-primary/25 text-primary-dark text-xs font-medium hover:bg-primary hover:text-on-primary transition-colors"
        >
          <span>{chip.label}</span>
          <X className="w-3 h-3" />
        </button>
      ))}
      <button
        type="button"
        onClick={onResetAll}
        className="text-xs font-semibold text-slate-500 hover:text-primary-dark px-2 py-1 transition-colors"
      >
        Clear All
      </button>
    </div>
  );
};
