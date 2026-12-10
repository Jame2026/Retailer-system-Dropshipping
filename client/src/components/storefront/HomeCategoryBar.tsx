import React from 'react';

export interface HomeCategoryOption { label: string; id: string; }

export const HOME_CATEGORIES: HomeCategoryOption[] = [
  { label: 'All', id: '' },
  { label: "Women's", id: '2FE8A083-5E7B-4179-896D-561EA116F730' },
  { label: "Men's", id: 'B8302697-CF47-4211-9BD0-DFE8995AEB30' },
  { label: 'Jewelry', id: '2837816E-2FEA-4455-845C-6F40C6D70D1E' },
  { label: 'Bags & Shoes', id: '2415A90C-5D7B-4CC7-BA8C-C0949F9FF5D8' },
  { label: 'Electronics', id: 'D9E66BF8-4E81-4CAB-A425-AEDEC5FBFBF2' },
  { label: 'Home & Garden', id: '52FC6CA5-669B-4D0B-B1AC-415675931399' },
];

export interface HomeCategoryBarProps {
  selectedCategory: string;
  onSelectCategory: (id: string) => void;
  maxPrice?: number;
  onSelectMaxPrice: (price?: number) => void;
}

export const HomeCategoryBar: React.FC<HomeCategoryBarProps> = ({
  selectedCategory, onSelectCategory, maxPrice, onSelectMaxPrice,
}) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
      {HOME_CATEGORIES.map((cat) => {
        const active = selectedCategory === cat.id;
        return (
          <button key={cat.id} type="button" aria-pressed={active} onClick={() => onSelectCategory(cat.id)}
            className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-colors ${
              active ? 'bg-[#0E8478] text-white' : 'bg-white border border-slate-200 text-slate-600 hover:border-[#0E8478] hover:text-[#0a6b61]'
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
          <button key={opt.label} type="button" aria-pressed={active} onClick={() => onSelectMaxPrice(opt.value)}
            className={`px-3.5 py-2 rounded-full text-sm font-semibold transition-colors ${
              active ? 'bg-[#0E8478] text-white' : 'bg-white border border-slate-200 text-slate-600 hover:border-[#0E8478] hover:text-[#0a6b61]'
            }`}>
            {opt.label}
          </button>
        );
      })}
    </div>
  </div>
);
