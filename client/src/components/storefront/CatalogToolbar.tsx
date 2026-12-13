import React from 'react';
import { LayoutGrid, List } from 'lucide-react';

export interface CatalogToolbarProps {
  viewMode: 'grid' | 'list';
  onViewModeChange: (mode: 'grid' | 'list') => void;
  totalCount: number;
  displayedCount?: number;
  page: number;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  sortBy: string;
  onSortByChange: (sort: string) => void;
}

export const CatalogToolbar: React.FC<CatalogToolbarProps> = ({
  viewMode,
  onViewModeChange,
  totalCount,
  displayedCount,
  page,
  pageSize,
  onPageSizeChange,
  sortBy,
  onSortByChange,
}) => {
  const effectiveCount = displayedCount === 0 ? 0 : totalCount;
  const startItem = effectiveCount > 0 ? Math.min((page - 1) * pageSize + 1, effectiveCount) : 0;
  const endItem = Math.min(page * pageSize, totalCount);

  return (
    <div className="bg-white p-3 rounded-box border border-base-300 shadow-card flex flex-wrap items-center justify-between gap-4 text-xs font-semibold text-slate-700">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-pressed={viewMode === 'grid'}
          onClick={() => onViewModeChange('grid')}
          className={`p-2 rounded-lg border transition-colors ${
            viewMode === 'grid'
              ? 'bg-primary text-white border-primary'
              : 'border-slate-300 text-slate-500 hover:bg-slate-100'
          }`}
          title="Grid View"
          aria-label="Grid View"
        >
          <LayoutGrid className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-pressed={viewMode === 'list'}
          onClick={() => onViewModeChange('list')}
          className={`p-2 rounded-lg border transition-colors ${
            viewMode === 'list'
              ? 'bg-primary text-white border-primary'
              : 'border-slate-300 text-slate-500 hover:bg-slate-100'
          }`}
          title="List View"
          aria-label="List View"
        >
          <List className="w-4 h-4" />
        </button>
        <span className="text-slate-500 ml-2">
          {effectiveCount > 0 ? (
            <>
              Showing <strong className="text-slate-900">{startItem}</strong> -{' '}
              <strong className="text-slate-900">{endItem}</strong> of{' '}
              <strong className="text-slate-900">{totalCount.toLocaleString()}</strong> items
            </>
          ) : (
            <>Showing 0 items</>
          )}
        </span>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <label htmlFor="catalog-page-size" className="text-slate-500">Show:</label>
          <select
            id="catalog-page-size"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="bg-base-200 border border-transparent rounded-full px-3 py-1.5 text-slate-800 focus:outline-none focus:border-primary focus:bg-white cursor-pointer"
          >
            <option value={12}>12</option>
            <option value={24}>24</option>
            <option value={48}>48</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="catalog-sort-by" className="text-slate-500">Sort By:</label>
          <select
            id="catalog-sort-by"
            value={sortBy}
            onChange={(e) => onSortByChange(e.target.value)}
            className="bg-base-200 border border-transparent rounded-full px-3 py-1.5 text-slate-800 focus:outline-none focus:border-primary focus:bg-white cursor-pointer"
          >
            <option value="featured">Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="newest">Newest Arrivals</option>
          </select>
        </div>
      </div>
    </div>
  );
};
