import React from 'react';
import { SlidersHorizontal, RotateCcw } from 'lucide-react';

export interface CategorySidebarProps {
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  maxPrice: number;
  onChangeMaxPrice: (price: number) => void;
  onSelectMaxPricePreset?: (price: number) => void;
  onResetFilters: () => void;
  categoriesList?: Array<{ name: string; count: number; id?: string }>;
  loading?: boolean;
}



const PRICE_PRESETS = [
  { label: 'Any', value: 300 },
  { label: '< $25', value: 25 },
  { label: '< $50', value: 50 },
  { label: '< $100', value: 100 },
];

export const CategorySidebar: React.FC<CategorySidebarProps> = ({
  selectedCategory, onSelectCategory, maxPrice, onChangeMaxPrice,
  onSelectMaxPricePreset, onResetFilters, categoriesList, loading = false,
}) => {
  const categories = categoriesList?.length ? categoriesList : [{ name: 'All Categories', count: 0, id: '' }];

  return (
    <aside className="w-full lg:w-60 shrink-0 space-y-5 bg-white p-4 rounded-box border border-base-300 shadow-card text-slate-800 lg:sticky lg:top-32">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <SlidersHorizontal className="w-4 h-4 text-primary-dark" />
          Filters
        </div>
        <button type="button" onClick={onResetFilters} className="flex items-center gap-1 text-xs text-slate-600 hover:text-primary-dark transition-colors">
          <RotateCcw className="w-3 h-3" /> Reset
        </button>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-600 pb-1 border-b border-slate-100">Categories</p>
        {loading ? (
          <div className="space-y-2 py-2" aria-label="Loading categories">
            {[1, 2, 3, 4].map((item) => <div key={item} className="h-7 rounded-md bg-slate-100 animate-pulse" />)}
          </div>
        ) : categories.map((cat) => {
          const active = (selectedCategory === '' && cat.name === 'All Categories')
            || selectedCategory === cat.name
            || (Boolean(cat.id) && selectedCategory === cat.id);
          return (
            <button key={cat.name} type="button"
              onClick={() => onSelectCategory(cat.name === 'All Categories' ? '' : (cat.id || cat.name))}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] transition-colors text-left ${
                active ? 'bg-primary text-white font-semibold shadow-sm' : 'text-slate-700 hover:bg-primary-tint hover:text-primary-dark'
              }`}>
              <span className="truncate">{cat.name}</span>
              {cat.count > 0 && <span className="text-slate-600 text-xs ml-1 shrink-0">{cat.count}</span>}
            </button>
          );
        })}
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-1">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-600">Max Price</p>
          <span className="text-xs font-bold text-primary-dark">{maxPrice >= 300 ? 'Any ($300+)' : `Under $${maxPrice}`}</span>
        </div>
        <input type="range" min="10" max="300" step="5" value={maxPrice}
          onChange={(e) => onChangeMaxPrice(Number(e.target.value))}
          aria-label="Maximum price filter"
          className="w-full accent-primary cursor-pointer" />
        <div className="flex justify-between text-xs text-slate-600">
          <span>$10</span><span>$300+</span>
        </div>
        <div className="grid grid-cols-4 gap-1 pt-0.5">
          {PRICE_PRESETS.map((preset) => {
            const active = maxPrice === preset.value;
            return (
              <button key={preset.label} type="button"
                onClick={() => (onSelectMaxPricePreset || onChangeMaxPrice)(preset.value)}
                className={`py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  active ? 'bg-primary text-white' : 'bg-base-200 border border-transparent text-slate-700 hover:border-primary hover:text-primary-dark'
                }`}>
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
