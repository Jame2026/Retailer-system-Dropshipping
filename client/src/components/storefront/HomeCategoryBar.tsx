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

export const HomeCategoryBar: React.FC<HomeCategoryBarProps> = ({
  selectedCategory, onSelectCategory, maxPrice, onSelectMaxPrice, categories = HOME_CATEGORIES,
}) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div className="flex items-center gap-2 overflow-x-auto pb-1">
      {categories.map((cat) => {
        const active = selectedCategory === cat.id;
        return (
          <button key={cat.id} type="button" onClick={() => onSelectCategory(cat.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              active ? 'bg-primary text-on-primary' : 'bg-white border border-slate-200 text-slate-600 hover:border-primary hover:text-primary-dark'
            }`}>
            {cat.label}
          </button>
        );
      })}
    </div>
    <div className="flex items-center gap-1.5 shrink-0">
      {[{ label: 'Any Price', value: undefined }, { label: 'Under $25', value: 25 }, { label: 'Under $50', value: 50 }].map((opt) => {
        const active = maxPrice === opt.value;
        return (
          <button key={opt.label} type="button" onClick={() => onSelectMaxPrice(opt.value)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              active ? 'bg-primary text-on-primary' : 'bg-white border border-slate-200 text-slate-600 hover:border-primary hover:text-primary-dark'
            }`}>
            {opt.label}
          </button>
        );
      })}
    </div>
  </div>
);
