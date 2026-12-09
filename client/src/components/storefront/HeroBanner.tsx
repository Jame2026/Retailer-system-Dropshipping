import React from 'react';
import { NavLink } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Truck } from 'lucide-react';
import { HOME_CATEGORIES } from './HomeCategoryBar.js';
import { HeroSpotlightGrid } from './HeroSpotlightGrid.js';
import { ProductItem } from './ProductCard.js';

export interface HeroBannerProps {
  featuredProducts?: ProductItem[];
  loadingFeatured?: boolean;
  selectedCategory?: string;
  onSelectCategory?: (id: string) => void;
  onExploreDeals?: () => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  featuredProducts = [],
  loadingFeatured = false,
  selectedCategory = '',
  onSelectCategory,
  onExploreDeals,
}) => (
  <section className="bg-gradient-to-br from-[#f2faf8] via-white to-[#f8fafc] border-b border-slate-200">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-11">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 space-y-5">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-slate-200 shadow-sm text-slate-700 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-[#0E8478]" />
            Verified Direct Catalog
          </span>

          <h1 className="text-3xl sm:text-4xl lg:text-[40px] font-extrabold text-slate-900 tracking-tight leading-[1.12]">
            Elevated Everyday Goods, <span className="text-[#0E8478]">Delivered Direct.</span>
          </h1>

          <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-md">
            Discover vetted home, tech, and wardrobe staples backed by live carrier tracking and a 6-hour cancellation guarantee.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onExploreDeals?.()}
              className="px-5 py-2.5 rounded-xl bg-[#0E8478] hover:bg-[#0a6b61] text-white text-sm font-semibold shadow-sm transition-colors inline-flex items-center gap-2"
            >
              Explore Featured <ArrowRight className="w-4 h-4" />
            </button>
            <NavLink
              to="/shop"
              className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#0E8478] text-slate-700 hover:text-[#0E8478] text-sm font-semibold transition-colors"
            >
              Full Catalog
            </NavLink>
          </div>

          <div className="pt-1 flex flex-wrap gap-1.5">
            {HOME_CATEGORIES.slice(0, 5).map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => { onSelectCategory?.(cat.id); onExploreDeals?.(); }}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#0E8478] text-white shadow-sm'
                      : 'bg-white border border-slate-200 text-slate-600 hover:border-[#0E8478] hover:text-[#0E8478]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#0E8478]" /> 6h Free Cancel
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-[#0E8478]" /> Tracked Worldwide
            </span>
          </div>
        </div>

        <div className="lg:col-span-7">
          <HeroSpotlightGrid featuredProducts={featuredProducts} loading={loadingFeatured} />
        </div>
      </div>
    </div>
  </section>
);
