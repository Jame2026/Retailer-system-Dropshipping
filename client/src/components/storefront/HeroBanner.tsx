import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { ArrowRight, ShoppingBag, Eye } from 'lucide-react';
import { ProductItem } from './ProductCard.js';
import { useCart } from '../../context/CartContext.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { StoreProductModal } from './StoreProductModal.js';

export interface HeroBannerProps {
  featuredProducts?: ProductItem[];
  onExploreDeals?: () => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({ featuredProducts = [], onExploreDeals }) => {
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [previewProduct, setPreviewProduct] = useState<ProductItem | null>(null);
  const spotlights = featuredProducts.slice(0, 3);

  return (
    <section className="w-full bg-white border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-10 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">

          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs font-semibold text-[#0E8478] uppercase tracking-widest">
              Free Shipping on orders $75+
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 leading-tight">
              Quality products,<br />delivered to you.
            </h1>
            <p className="text-sm text-slate-500 max-w-sm leading-relaxed">
              Clothing, accessories, watches, and home goods — with transparent pricing and real-time tracking.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <NavLink
                to="/shop"
                className="px-5 py-2.5 bg-[#0E8478] hover:bg-[#0a6b61] text-white font-semibold text-sm rounded-lg transition-colors inline-flex items-center gap-2"
              >
                Shop Now <ArrowRight className="w-4 h-4" />
              </NavLink>
              {onExploreDeals && (
                <button
                  type="button"
                  onClick={onExploreDeals}
                  className="px-5 py-2.5 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 font-semibold text-sm rounded-lg transition-colors"
                >
                  Browse Featured
                </button>
              )}
            </div>
            <div className="flex items-center gap-5 text-xs text-slate-400">
              <span>✓ 6-Hour Order Protection</span>
              <span>✓ Live Tracking</span>
            </div>
          </div>

          <div className="lg:col-span-7">
            {spotlights.length > 0 ? (
              <div className="grid grid-cols-3 gap-4">
                {spotlights.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => navigate(`/shop/${item.id}`)}
                    className="group cursor-pointer rounded-xl bg-slate-50 border border-slate-200 hover:border-[#0E8478] hover:shadow-md transition-all duration-200 overflow-hidden"
                  >
                    <div className="relative aspect-[4/5] overflow-hidden bg-slate-100">
                      <img src={item.image} alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      {item.originalPrice && item.originalPrice > item.price && (
                        <div className="absolute top-2 right-2 px-1.5 py-0.5 bg-red-500 text-white text-[10px] font-bold rounded">
                          -{Math.round((1 - item.price / item.originalPrice) * 100)}%
                        </div>
                      )}
                    </div>
                    <div className="p-2.5 space-y-1.5">
                      <p className="text-xs font-medium text-slate-800 line-clamp-1">{item.title}</p>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-900">{formatCurrency(item.price)}</span>
                        <div className="flex gap-1">
                          <button type="button" onClick={(e) => { e.stopPropagation(); setPreviewProduct(item); }}
                            className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-[#0E8478] hover:border-[#0E8478] transition-colors">
                            <Eye className="w-3 h-3" />
                          </button>
                          <button type="button" onClick={(e) => { e.stopPropagation(); addToCart(item, 1); }}
                            className="p-1.5 rounded-lg bg-[#0E8478] hover:bg-[#0a6b61] text-white transition-colors">
                            <ShoppingBag className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-4">
                {[1, 2, 3].map((n) => <div key={n} className="aspect-[4/5] rounded-xl bg-slate-100 animate-pulse" />)}
              </div>
            )}
          </div>
        </div>
      </div>

      {previewProduct && (
        <StoreProductModal product={previewProduct} isOpen onClose={() => setPreviewProduct(null)} />
      )}
    </section>
  );
};
