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
            className={`px-4 py-2 rounded-full text-[13px] font-semibold whitespace-nowrap shadow-sm transition-all ${
              active ? 'bg-primary text-white shadow-md' : 'bg-white border border-base-300 text-slate-700 hover:border-primary hover:text-primary-dark hover:-translate-y-0.5'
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
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
              active ? 'bg-primary text-white shadow-md' : 'bg-white border border-base-300 text-slate-700 hover:border-primary hover:text-primary-dark hover:-translate-y-0.5'
            }`}>
            {opt.label}
          </button>
        );
      })}
    </div>
  </div>
);
