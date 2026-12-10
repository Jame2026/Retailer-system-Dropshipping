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
}

const DEFAULT_CATS = [
  { name: 'All Categories', count: 0, id: '' },
  { name: "Women's Clothing", count: 0, id: '2FE8A083-5E7B-4179-896D-561EA116F730' },
  { name: "Men's Clothing", count: 0, id: 'B8302697-CF47-4211-9BD0-DFE8995AEB30' },
  { name: 'Jewelry & Watches', count: 0, id: '2837816E-2FEA-4455-845C-6F40C6D70D1E' },
  { name: 'Bags & Shoes', count: 0, id: '2415A90C-5D7B-4CC7-BA8C-C0949F9FF5D8' },
  { name: 'Consumer Electronics', count: 0, id: 'D9E66BF8-4E81-4CAB-A425-AEDEC5FBFBF2' },
  { name: 'Sports & Outdoors', count: 0, id: '4B397425-26C1-4D0E-B6D2-96B0B03689DB' },
  { name: 'Home & Garden', count: 0, id: '52FC6CA5-669B-4D0B-B1AC-415675931399' },
  { name: 'Pet Supplies', count: 0, id: '2409110611570657700' },
];

const PRICE_PRESETS = [
  { label: 'Any', value: 300 },
  { label: '< $25', value: 25 },
  { label: '< $50', value: 50 },
  { label: '< $100', value: 100 },
];

export const CategorySidebar: React.FC<CategorySidebarProps> = ({
  selectedCategory, onSelectCategory, maxPrice, onChangeMaxPrice,
  onSelectMaxPricePreset, onResetFilters, categoriesList,
}) => {
  const categories = categoriesList?.length ? categoriesList : DEFAULT_CATS;

  return (
    <aside className="w-full lg:w-60 lg:sticky lg:top-32 shrink-0 space-y-5 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-sm text-slate-800">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <SlidersHorizontal className="w-4 h-4 text-[#0a6b61]" />
          Filters
        </div>
        <button type="button" onClick={onResetFilters} className="flex items-center gap-1 text-xs text-slate-600 hover:text-[#0a6b61] transition-colors">
          <RotateCcw className="w-3 h-3" /> Reset
        </button>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-600 pb-1 border-b border-slate-100">Categories</p>
        {categories.map((cat) => {
          const active = (selectedCategory === '' && cat.name === 'All Categories')
            || selectedCategory === cat.name
            || (Boolean(cat.id) && selectedCategory === cat.id);
          return (
            <button key={cat.name} type="button" aria-pressed={active}
              onClick={() => onSelectCategory(cat.name === 'All Categories' ? '' : (cat.id || cat.name))}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm transition-colors text-left ${
                active ? 'bg-[#f0faf9] text-[#0a6b61] font-semibold' : 'text-slate-600 hover:bg-slate-50 hover:text-[#0a6b61]'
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
          <span className="text-xs font-bold text-[#0a6b61]">{maxPrice >= 300 ? 'Any ($300+)' : `Under $${maxPrice}`}</span>
        </div>
        <input type="range" min="10" max="300" step="5" value={maxPrice}
          onChange={(e) => onChangeMaxPrice(Number(e.target.value))}
          aria-label="Maximum price filter"
          className="w-full accent-[#0E8478] cursor-pointer" />
        <div className="flex justify-between text-xs text-slate-600">
          <span>$10</span><span>$300+</span>
        </div>
        <div className="grid grid-cols-4 gap-1 pt-0.5">
          {PRICE_PRESETS.map((preset) => {
            const active = maxPrice === preset.value;
            return (
              <button key={preset.label} type="button" aria-pressed={active}
                onClick={() => (onSelectMaxPricePreset || onChangeMaxPrice)(preset.value)}
                className={`py-1 rounded-md text-xs font-semibold transition-colors ${
                  active ? 'bg-[#0E8478] text-white' : 'bg-slate-50 border border-slate-200 text-slate-600 hover:border-[#0E8478] hover:text-[#0a6b61]'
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
