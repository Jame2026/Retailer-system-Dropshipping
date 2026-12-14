import React from 'react';
import { NavLink } from 'react-router-dom';
import { ChevronRight, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import { HOME_CATEGORIES, HomeCategoryOption } from './HomeCategoryBar.js';
import { HeroCarousel } from './HeroCarousel.js';
import { ProductItem } from './ProductCard.js';

export interface HeroBannerProps {
  featuredProducts?: ProductItem[];
  loadingFeatured?: boolean;
  selectedCategory?: string;
  onSelectCategory?: (id: string) => void;
  onExploreDeals?: () => void;
  categories?: HomeCategoryOption[];
}

const PERKS = [
  { icon: Truck, label: 'Tracked delivery', to: '/policies/shipping' },
  { icon: ShieldCheck, label: '6-hour free cancellation', to: '/policies/refunds' },
  { icon: RotateCcw, label: 'Easy returns', to: '/policies/refunds' },
];

export const HeroBanner: React.FC<HeroBannerProps> = ({
  featuredProducts = [],
  loadingFeatured = false,
  selectedCategory = '',
  onSelectCategory,
  onExploreDeals,
  categories = HOME_CATEGORIES,
}) => {
  const listed = categories.filter((c) => c.id).slice(0, 7);
  return (
    <section className="bg-base-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)] gap-4">          <aside aria-label="Shop by category" className="hidden lg:flex flex-col h-[340px] bg-white rounded-box shadow-card p-2">
            <p className="px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-muted">Shop by category</p>
            {listed.length === 0 && <p className="px-3 py-3 text-xs text-muted">Categories load here.</p>}
            {listed.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => { onSelectCategory?.(cat.id); onExploreDeals?.(); }}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] text-left transition-colors ${
                  selectedCategory === cat.id ? 'bg-primary text-white font-semibold' : 'text-slate-700 hover:bg-primary-tint hover:text-primary-dark'
                }`}
              >
                <span className="truncate">{cat.label}</span>
                <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden="true" />
              </button>
            ))}
            <NavLink to="/shop" className="mt-auto px-3 py-2 text-[13px] font-semibold text-primary-dark hover:underline">
              All categories &rarr;
            </NavLink>
          </aside>

          <HeroCarousel products={featuredProducts} loading={loadingFeatured} />
        </div>

        <ul className="grid grid-cols-3 gap-2 bg-white rounded-box shadow-card px-2 py-2.5">
          {PERKS.map(({ icon: Icon, label, to }) => (
            <li key={label}>
              <NavLink to={to} className="flex items-center justify-center gap-2 px-2 py-1 text-[12px] sm:text-[13px] font-medium text-slate-700 hover:text-primary-dark transition-colors">
                <Icon className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};