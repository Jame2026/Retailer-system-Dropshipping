import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { FALLBACK_CJ_CATEGORIES } from '../../config/constants.js';

export interface CatalogBreadcrumbBarProps {
  categoryOrTag?: string | null;
  searchQuery?: string;
  categoriesList?: Array<{ name: string; count: number; id?: string }>;
  isRefreshing?: boolean;
}

export const CatalogBreadcrumbBar: React.FC<CatalogBreadcrumbBarProps> = ({
  categoryOrTag,
  searchQuery,
  categoriesList,
  isRefreshing,
}) => {
  const resolvedName = React.useMemo(() => {
    if (searchQuery) return `Search: "${searchQuery}"`;
    if (!categoryOrTag) return 'All Products';
    const metaMatch = categoriesList?.find(
      (c) => c.id?.toLowerCase() === categoryOrTag.toLowerCase() || c.name.toLowerCase() === categoryOrTag.toLowerCase()
    );
    if (metaMatch) return metaMatch.name;
    const found = FALLBACK_CJ_CATEGORIES.find(
      (c) => c.categoryId.toLowerCase() === categoryOrTag.toLowerCase()
    );
    return found ? found.categoryName : categoryOrTag;
  }, [categoryOrTag, searchQuery, categoriesList]);

  return (
    <div className="flex items-center justify-between">
      <nav aria-label="Breadcrumb" className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
        <Link to="/" className="hover:text-primary-dark transition-colors">Home</Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
        <Link to="/shop" className="hover:text-primary-dark transition-colors">Shop</Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
        <span className="text-primary-dark font-bold truncate max-w-[260px] sm:max-w-md">{resolvedName}</span>
      </nav>
      {isRefreshing && (
        <span className="text-xs font-medium text-primary-dark">Updating catalog...</span>
      )}
    </div>
  );
};
