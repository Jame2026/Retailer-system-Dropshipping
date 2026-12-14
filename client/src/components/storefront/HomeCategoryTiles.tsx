import React from 'react';
import { Backpack, Baby, Camera, Car, Dumbbell, Gamepad2, Gift, Headphones, Home, Laptop, Package, PawPrint, Shirt, Smartphone, Sparkles, Watch, Wrench } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { HomeCategoryOption } from './HomeCategoryBar.js';

const ICONS: Array<[RegExp, LucideIcon]> = [
  [/cloth|apparel|women|men|fashion|wear|shirt/, Shirt],
  [/phone|mobile|electronic/, Smartphone],
  [/computer|laptop|office/, Laptop],
  [/home|garden|furniture|kitchen|decor/, Home],
  [/watch|jewel|accessor/, Watch],
  [/beauty|health|care/, Sparkles],
  [/baby|kid|toy|mother/, Baby],
  [/sport|outdoor|fitness/, Dumbbell],
  [/auto|car|motor|vehicle/, Car],
  [/game/, Gamepad2],
  [/bag|luggage|shoe/, Backpack],
  [/pet/, PawPrint],
  [/tool|hardware/, Wrench],
  [/audio|head|speaker/, Headphones],
  [/camera|photo/, Camera],
  [/gift|party/, Gift],
];

const TONES = [
  'bg-primary-tint text-primary-dark',
  'bg-amber-50 text-amber-700',
  'bg-sky-50 text-sky-700',
  'bg-rose-50 text-rose-700',
  'bg-violet-50 text-violet-700',
  'bg-emerald-50 text-emerald-700',
];

const iconFor = (label: string): LucideIcon => ICONS.find(([re]) => re.test(label.toLowerCase()))?.[1] ?? Package;

interface HomeCategoryTilesProps {
  categories: HomeCategoryOption[];
  selectedCategory: string;
  onSelectCategory: (id: string) => void;
}
/** Icon tiles for fast category browsing. Scrolls sideways on phones, a grid on desktop. */
export const HomeCategoryTiles: React.FC<HomeCategoryTilesProps> = ({ categories, selectedCategory, onSelectCategory }) => {
  const tiles = categories.filter((c) => c.id).slice(0, 10);
  if (tiles.length === 0) return null;
  return (
    <section aria-label="Shop by category" className="max-w-7xl mx-auto px-4 sm:px-6 pb-6">
      <div className="flex gap-3 overflow-x-auto scrollbar-hide snap-x lg:grid lg:grid-cols-10 lg:overflow-visible">
        {tiles.map((cat, i) => {
          const Icon = iconFor(cat.label);
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectCategory(cat.id)}
              className={`group snap-start shrink-0 w-[92px] lg:w-auto flex flex-col items-center gap-2 rounded-box p-3 border transition-all hover:-translate-y-1 hover:shadow-card-hover ${
                active ? 'bg-primary text-white border-primary shadow-md' : 'bg-white border-base-300'
              }`}
            >
              <span className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110 group-hover:-rotate-3 ${active ? 'bg-white/20 text-white' : TONES[i % TONES.length]}`}>
                <Icon className="w-6 h-6" aria-hidden="true" />
              </span>
              <span className="text-[13px] font-semibold leading-tight text-center line-clamp-2">{cat.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
};