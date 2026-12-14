import React from 'react';

export interface HomeCategoryOption { label: string; id: string; }

export const HOME_CATEGORIES: HomeCategoryOption[] = [{ label: 'All', id: '' }];

export interface HomeCategoryBarProps {
  selectedCategory: string;
  onSelectCategory: (id: string) => void;
  maxPrice?: number;
  onSelectMaxPrice: (price?: number) => void;
  categories?: HomeCategoryOption[];
}

const PRICE_OPTIONS = [
  { label: 'Any price', value: '' },
  { label: 'Under $25', value: '25' },
  { label: 'Under $50', value: '50' },
];

export const HomeCategoryBar: React.FC<HomeCategoryBarProps> = ({
  selectedCategory, onSelectCategory, maxPrice, onSelectMaxPrice, categories = HOME_CATEGORIES,
}) => (
  <div className="flex items-center gap-3">
    <div className="min-w-0 flex-1 flex items-center gap-2 overflow-x-auto scrollbar-hide py-1">
      {categories.map((cat) => {
        const active = selectedCategory === cat.id;
        return (
          <button key={cat.id} type="button" onClick={() => onSelectCategory(cat.id)}
            aria-pressed={active}
            className={`px-4 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition-colors ${
              active ? 'bg-neutral text-white' : 'bg-white border border-base-300 text-slate-700 hover:border-primary hover:text-primary-dark'
            }`}>
            {cat.label}
          </button>
        );
      })}
    </div>
    <label className="shrink-0 flex items-center gap-2 text-xs font-medium text-muted">
      <span className="hidden sm:inline">Price</span>
      <select
        aria-label="Maximum price"
        value={maxPrice === undefined ? '' : String(maxPrice)}
        onChange={(e) => onSelectMaxPrice(e.target.value ? Number(e.target.value) : undefined)}
        className="select select-sm h-9 min-h-9 rounded-full bg-white border border-base-300 text-slate-800 text-[13px] font-semibold focus:outline-none focus:border-primary"
      >
        {PRICE_OPTIONS.map((o) => <option key={o.label} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  </div>
);