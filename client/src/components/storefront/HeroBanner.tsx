import React from 'react';
import { NavLink } from 'react-router-dom';
import { ChevronRight, Package, ShieldCheck, Truck } from 'lucide-react';
import { HOME_CATEGORIES, HomeCategoryOption } from './HomeCategoryBar.js';
import { HeroCarousel } from './HeroCarousel.js';
import { ProductItem } from './ProductCard.js';
import { FREE_SHIPPING_THRESHOLD } from '../../utils/storeOrders.js';

export interface HeroBannerProps {
  featuredProducts?: ProductItem[];
  loadingFeatured?: boolean;
  selectedCategory?: string;
  onSelectCategory?: (id: string) => void;
  onExploreDeals?: () => void;
  categories?: HomeCategoryOption[];
}

const TILES = [
  { icon: Truck, title: 'Free shipping', text: `On orders over $${FREE_SHIPPING_THRESHOLD}`, to: '/policies/shipping', tone: 'bg-primary-tint text-primary-dark' },
  { icon: ShieldCheck, title: '6-hour cancel', text: 'Change your mind, no fee', to: '/policies/refunds', tone: 'bg-amber-50 text-amber-700' },
  { icon: Package, title: 'Track orders', text: 'Updates once shipped', to: '/user?tab=orders', tone: 'bg-sky-50 text-sky-700' },
];

export const HeroBanner: React.FC<HeroBannerProps> = ({
  featuredProducts = [],
  loadingFeatured = false,
  selectedCategory = '',
  onSelectCategory,
  onExploreDeals,
  categories = HOME_CATEGORIES,
}) => {
  const listed = categories.filter((c) => c.id).slice(0, 8);
  return (
    <section className="bg-base-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)_230px] gap-4">        <aside aria-label="Shop by category" className="hidden lg:flex flex-col bg-white rounded-box shadow-card p-2">
          <p className="px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Shop by category</p>
          {listed.length === 0 && <p className="px-3 py-3 text-xs text-slate-500">Categories load here.</p>}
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
        </aside>

        <HeroCarousel products={featuredProducts} loading={loadingFeatured} />

        <div className="grid grid-cols-3 lg:grid-cols-1 gap-3">
          {TILES.map(({ icon: Icon, title, text, to, tone }) => (
            <NavLink key={title} to={to} className="group flex flex-col lg:flex-row items-start lg:items-center gap-2.5 bg-white rounded-box shadow-card hover:shadow-card-hover hover:-translate-y-0.5 transition-all p-3.5">
              <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tone}`}><Icon className="w-5 h-5" aria-hidden="true" /></span>
              <span className="leading-tight">
                <span className="block text-[13px] font-bold text-slate-900">{title}</span>
                <span className="block text-[11px] text-slate-500 mt-0.5">{text}</span>
              </span>
            </NavLink>
          ))}
        </div>
      </div>
    </section>
  );
};