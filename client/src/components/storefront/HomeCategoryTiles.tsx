import React from 'react';
import {
  Backpack, Baby, Camera, Car, Dumbbell, Gamepad2, Gift, Headphones, Home, Laptop,
  LayoutGrid, Package, PawPrint, Shirt, Smartphone, Sparkles, Watch, Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { HomeCategoryOption } from './HomeCategoryBar.js';

const ICONS: Array<[RegExp, LucideIcon]> = [
  [/^all$|everything/, LayoutGrid],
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

const iconFor = (label: string): LucideIcon => ICONS.find(([re]) => re.test(label.toLowerCase()))?.[1] ?? Package;

interface HomeCategoryTilesProps {
  categories: HomeCategoryOption[];
  selectedCategory: string;
  onSelectCategory: (id: string) => void;
}

/** One scrolling row of round category icons: the fastest way into the catalog. */
export const HomeCategoryTiles: React.FC<HomeCategoryTilesProps> = ({
  categories,
  selectedCategory,
  onSelectCategory,
}) => {
  const tiles = categories.slice(0, 11);
  if (tiles.length === 0) return null;

  return (
    <section aria-label="Shop by category" className="max-w-7xl mx-auto px-3 sm:px-6 pb-4">
      <div className="flex gap-1 sm:gap-3 overflow-x-auto scrollbar-hide snap-x py-1">
        {tiles.map((cat) => {
          const Icon = iconFor(cat.label);
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id || 'all'}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectCategory(cat.id)}
              className="group snap-start shrink-0 w-[76px] sm:w-[88px] flex flex-col items-center gap-2 pt-1 pb-2 rounded-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            >
              <span
                className={`w-14 h-14 sm:w-16 sm:h-16 rounded-pill flex items-center justify-center border-2 transition-colors duration-150 ease-out ${
                  active
                    ? 'bg-primary border-primary text-white'
                    : 'bg-card border-line text-primary-dark group-hover:border-primary'
                }`}
              >
                <Icon className="w-6 h-6" aria-hidden="true" />
              </span>
              <span
                className={`text-ds-caption font-semibold leading-tight text-center line-clamp-2 ${
                  active ? 'text-primary-dark' : 'text-body'
                }`}
              >
                {cat.label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
