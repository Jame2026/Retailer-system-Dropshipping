import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import { ProductCard, ProductItem } from './ProductCard.js';

interface DealsRailProps {
  products: ProductItem[];
}

/** Horizontal scroll rail of products that are genuinely discounted. Hidden when fewer than two. */
export const DealsRail: React.FC<DealsRailProps> = ({ products }) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const deals = products.filter((p) => p.originalPrice && p.originalPrice > p.price);
  if (deals.length < 2) return null;

  const scrollBy = (dir: 1 | -1) =>
    trackRef.current?.scrollBy({ left: dir * 520, behavior: 'smooth' });
  const arrow = 'btn btn-circle btn-sm btn-ghost border border-base-300 bg-white';

  return (
    <section aria-labelledby="deals-heading" className="max-w-7xl mx-auto px-4 sm:px-6 pt-2 pb-6">
      <div className="rounded-panel bg-gradient-to-r from-[#fff4e3] via-white to-white border border-amber-200/60 shadow-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-secondary/20 text-amber-700 flex items-center justify-center">
              <Flame className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="deals-heading" className="text-lg font-extrabold text-slate-900 leading-tight">Top Deals</h2>
              <p className="text-xs text-slate-500">Reduced prices on selected items</p>
            </div>
          </div>          <div className="flex items-center gap-1.5">
            <Link to="/shop" className="text-xs font-semibold text-primary-dark hover:underline mr-2">See all</Link>
            <button type="button" aria-label="Scroll deals left" onClick={() => scrollBy(-1)} className={arrow}>
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button type="button" aria-label="Scroll deals right" onClick={() => scrollBy(1)} className={arrow}>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div ref={trackRef} className="flex gap-4 overflow-x-auto snap-x snap-mandatory scrollbar-hide pb-1">
          {deals.map((p) => (
            <div key={p.id} className="snap-start shrink-0 w-[46%] sm:w-[240px]">
              <ProductCard product={p} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};