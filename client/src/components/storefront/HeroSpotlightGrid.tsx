import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Eye, ShieldCheck, ShoppingBag, Star } from 'lucide-react';
import { useCart } from '../../context/CartContext.js';
import { formatCurrency, formatCategoryLabel } from '../../utils/formatCurrency.js';
import { areAllVariantsOutOfStock } from '../../utils/productAvailability.js';
import { buildCartPayload } from '../../utils/storeOrders.js';
import { ProductItem } from './ProductCard.js';
import { StoreProductModal } from './StoreProductModal.js';

export interface HeroSpotlightGridProps {
  featuredProducts: ProductItem[];
  loading?: boolean;
}

const FALLBACK_IMG = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80';

const getDiscount = (item: ProductItem) =>
  item.originalPrice && item.originalPrice > item.price
    ? Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)
    : 0;

const formatCategory = (raw?: string) => formatCategoryLabel(raw, 'Featured');

export const HeroSpotlightGrid: React.FC<HeroSpotlightGridProps> = ({ featuredProducts, loading = false }) => {
  const { addToCart } = useCart();
  const [activeIndex, setActiveIndex] = useState(0);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [quickViewItem, setQuickViewItem] = useState<ProductItem | null>(null);

  useEffect(() => {
    setActiveIndex(0);
  }, [featuredProducts.length]);

  if (featuredProducts.length === 0) {
    if (loading) {
      return (
        <div className="space-y-3 animate-pulse">
          <div className="h-[310px] rounded-2xl bg-white border border-slate-200" />
          <div className="grid grid-cols-3 gap-3">
            {[1, 2, 3].map((n) => <div key={n} className="h-16 rounded-xl bg-white border border-slate-200" />)}
          </div>
        </div>
      );
    }
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-3 shadow-sm">
        <ShieldCheck className="w-9 h-9 text-primary-dark mx-auto" />
        <p className="text-sm font-bold text-slate-900">Verified Wholesale Catalog</p>
        <p className="text-xs text-slate-500 max-w-xs mx-auto">Browse apparel, tech, and home essentials directly in the shop.</p>
        <Link to="/shop" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold transition-colors">
          Browse Catalog <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  const activeItem = featuredProducts[activeIndex] || featuredProducts[0];
  const discount = getDiscount(activeItem);
  const isAdded = addedId === activeItem.id;
  const allVariantsOutOfStock = areAllVariantsOutOfStock(activeItem.variants);

  const handleQuickAdd = (item: ProductItem) => {
    if (item.variants && item.variants.length > 1) {
      setQuickViewItem(item);
      return;
    }
    addToCart(buildCartPayload(item), 1);
    setAddedId(item.id);
    setTimeout(() => setAddedId((prev) => (prev === item.id ? null : prev)), 1500);
  };

  return (
    <>
      <div className="space-y-3">
        <div className="group rounded-2xl bg-white border border-slate-200/90 hover:border-primary/50 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden grid grid-cols-1 sm:grid-cols-12">
          <div className="sm:col-span-6 relative min-h-[240px] sm:min-h-[300px] bg-slate-100 overflow-hidden">
            <Link to={`/shop/${activeItem.id}`} className="block w-full h-full">
              <img
                key={activeItem.id}
                src={activeItem.image || FALLBACK_IMG}
                alt={activeItem.title}
                onError={(e) => { (e.currentTarget as HTMLImageElement).src = FALLBACK_IMG; }}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 animate-fade-in"
              />
            </Link>
            <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/30 to-transparent pointer-events-none" />

            {discount > 0 && (
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-primary text-on-primary text-xs font-bold shadow-sm">
                -{discount}% OFF
              </span>
            )}

            <button
              type="button"
              onClick={() => setQuickViewItem(activeItem)}
              aria-label="Quick View Featured Product"
              title="Quick View"
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 backdrop-blur-sm border border-slate-200/80 text-slate-700 hover:text-primary-dark hover:border-primary shadow-sm flex items-center justify-center transition-colors"
            >
              <Eye className="w-4 h-4" />
            </button>
          </div>

          <div className="sm:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-primary-dark bg-primary-tint px-2.5 py-0.5 rounded-full border border-primary/20 truncate">
                  {formatCategory(activeItem.category)}
                </span>
                {activeItem.rating ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 shrink-0">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {activeItem.rating.toFixed(1)}
                  </span>
                ) : null}
              </div>

              <Link
                to={`/shop/${activeItem.id}`}
                className="block text-base sm:text-lg font-bold text-slate-900 line-clamp-3 leading-snug hover:text-primary-dark transition-colors"
              >
                {activeItem.title}
              </Link>

              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-primary-dark shrink-0" />
                {allVariantsOutOfStock ? 'Out of stock' : activeItem.variants?.length ? 'Availability varies by option' : 'Standard product'} · Tracking updates · 6h protection
              </p>
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-100">
              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl font-extrabold text-slate-900 font-mono">
                  {formatCurrency(activeItem.price)}
                </span>
                {activeItem.originalPrice && activeItem.originalPrice > activeItem.price && (
                  <span className="text-xs text-slate-600 line-through font-mono">
                    {formatCurrency(activeItem.originalPrice)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickAdd(activeItem)}
                  disabled={allVariantsOutOfStock}
                  className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors shadow-sm disabled:opacity-60 disabled:cursor-not-allowed ${allVariantsOutOfStock ? 'bg-slate-100 text-slate-500 border border-slate-200' : isAdded ? 'bg-primary-dark text-white' : 'bg-primary hover:bg-primary-hover text-on-primary'}`}
                >
                  {allVariantsOutOfStock ? 'Out of Stock' : isAdded ? <><Check className="w-4 h-4" /> Added to Cart</> : <><ShoppingBag className="w-4 h-4" /> Add to Cart</>}
                </button>
                <Link
                  to={`/shop/${activeItem.id}`}
                  aria-label="Open product details"
                  className="p-2.5 rounded-xl border border-slate-200 hover:border-primary text-slate-600 hover:text-primary-dark bg-white transition-colors"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {featuredProducts.slice(0, 3).map((item, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveIndex(idx)}
                className={`text-left p-2 rounded-xl border transition-all flex items-center gap-2.5 ${
                  active
                    ? 'bg-white border-primary ring-2 ring-primary/15 shadow-sm'
                    : 'bg-white/80 border-slate-200/80 hover:bg-white hover:border-slate-300'
                }`}
              >
                <div className="w-12 h-12 rounded-lg bg-slate-100 overflow-hidden shrink-0">
                  <img
                    src={item.image || FALLBACK_IMG}
                    alt={item.title}
                    onError={(e) => { (e.currentTarget as HTMLImageElement).src = FALLBACK_IMG; }}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className={`text-xs font-semibold line-clamp-1 ${active ? 'text-primary-dark' : 'text-slate-700'}`}>
                    {item.title}
                  </p>
                  <span className="text-xs font-bold text-slate-900 font-mono">
                    {formatCurrency(item.price)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {quickViewItem && (
        <StoreProductModal product={quickViewItem} isOpen={true} onClose={() => setQuickViewItem(null)} />
      )}
    </>
  );
};
