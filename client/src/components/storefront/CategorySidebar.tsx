import React from 'react';
import { SlidersHorizontal, RotateCcw } from 'lucide-react';

export interface CategorySidebarProps {
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  maxPrice: number;
  onChangeMaxPrice: (price: number) => void;
  selectedBrand: string;
  onSelectBrand: (brand: string) => void;
  onResetFilters: () => void;
  categoriesList?: Array<{ name: string; count: number; id?: string }>;
  brandsList?: Array<{ name: string; count: number }>;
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

export const CategorySidebar: React.FC<CategorySidebarProps> = ({
  selectedCategory, onSelectCategory, maxPrice, onChangeMaxPrice,
  selectedBrand, onSelectBrand, onResetFilters, categoriesList, brandsList,
}) => {
  const categories = categoriesList?.length ? categoriesList : DEFAULT_CATS;
  const brands = brandsList || [];

  return (
    <aside className="w-full lg:w-56 shrink-0 space-y-5 bg-white p-4 rounded-xl border border-slate-200 text-slate-800">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <SlidersHorizontal className="w-4 h-4 text-[#0E8478]" />
          Filters
        </div>
        <button onClick={onResetFilters} className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-[#0E8478] transition-colors">
          <RotateCcw className="w-3 h-3" /> Reset
        </button>
      </div>

      <div className="space-y-1">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 pb-1 border-b border-slate-100">Categories</p>
        {categories.map((cat) => {
          const active = (selectedCategory === '' && cat.name === 'All Categories')
            || selectedCategory === cat.name
            || (Boolean(cat.id) && selectedCategory === cat.id);
          return (
            <button key={cat.name}
              onClick={() => onSelectCategory(cat.name === 'All Categories' ? '' : (cat.id || cat.name))}
              className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-xs transition-colors text-left ${
                active ? 'bg-[#f0faf9] text-[#0E8478] font-semibold' : 'text-slate-600 hover:bg-slate-50'
              }`}>
              <span>{cat.name}</span>
              {cat.count > 0 && <span className="text-slate-400 text-[10px]">{cat.count}</span>}
            </button>
          );
        })}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between border-b border-slate-100 pb-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Max Price</p>
          <span className="text-xs font-bold text-[#0E8478]">${maxPrice}</span>
        </div>
        <input type="range" min="10" max="300" step="5" value={maxPrice}
          onChange={(e) => onChangeMaxPrice(Number(e.target.value))}
          className="w-full accent-[#0E8478] cursor-pointer" />
        <div className="flex justify-between text-[10px] text-slate-400">
          <span>$10</span><span>$300</span>
        </div>
      </div>

      {brands.length > 0 && (
        <div className="space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 pb-1 border-b border-slate-100">Brand</p>
          {brands.map((b) => {
            const active = (selectedBrand === '' && b.name === 'All Brands') || selectedBrand === b.name;
            return (
              <button key={b.name} onClick={() => onSelectBrand(b.name === 'All Brands' ? '' : b.name)}
                className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-xs transition-colors text-left ${
                  active ? 'bg-[#f0faf9] text-[#0E8478] font-semibold' : 'text-slate-600 hover:bg-slate-50'
                }`}>
                <span>{b.name}</span>
                <span className="text-slate-400 text-[10px]">{b.count}</span>
              </button>
            );
          })}
        </div>
      )}
    </aside>
  );
};
