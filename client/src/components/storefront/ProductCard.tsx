import React, { useState, useEffect } from 'react';
import fallbackImage from '../../assets/product-placeholder.svg';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext.js';
import { useSavedProducts } from '../../context/SavedProductsContext.js';
import { formatCurrency, formatCategoryLabel } from '../../utils/formatCurrency.js';
import { buildCartPayload } from '../../utils/storeOrders.js';
import { ShoppingBag, Eye, Heart, Check, Star } from 'lucide-react';
import { StoreProductModal } from './StoreProductModal.js';
import type { StorefrontProductVariant } from '../../../../server/shared/contracts.js';

/** The variant shape the catalog API returns. */
export type ProductVariantOption = StorefrontProductVariant;

export interface ProductItem {
  id: string;
  sku: string;
  title: string;
  price: number;
  originalPrice?: number;
  image: string;
  images?: string[];
  tag?: string;
  category: string;
  rating?: number;
  description?: string;
  variants?: ProductVariantOption[];
}

export interface ProductCardProps {
  product: ProductItem;
  viewMode?: 'grid' | 'list';
}

const FALLBACK_IMG = fallbackImage;

export const ProductCard: React.FC<ProductCardProps> = ({ product, viewMode = 'grid' }) => {
  const { addToCart } = useCart();
  const { isProductSaved, toggleSaveProduct } = useSavedProducts();
  const [added, setAdded] = useState(false);
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [imgSrc, setImgSrc] = useState(product.image);

  useEffect(() => { setImgSrc(product.image); }, [product.image]);

  const discountPct = product.originalPrice && product.originalPrice > product.price
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : 0;

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (product.variants && product.variants.length > 1) {
      setQuickViewOpen(true);
      return;
    }
    addToCart(buildCartPayload(product), 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  const isSaved = isProductSaved(product.id || product.sku);
  const productUrl = `/shop/${product.id}`;

  if (viewMode === 'list') {
    return (
      <>
        <div className="group bg-white rounded-2xl border border-slate-200/90 hover:border-[#0E8478]/50 hover:shadow-lg transition-all duration-200 flex flex-col sm:flex-row items-center gap-5 p-4">
          <Link to={productUrl} className="relative w-full sm:w-40 h-40 rounded-lg bg-slate-50/70 p-2 overflow-hidden shrink-0 block">
            {discountPct > 0 && (
              <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded bg-[#0E8478] text-white text-xs font-bold">
                -{discountPct}%
              </span>
            )}
            <img src={imgSrc} alt={product.title} onError={() => { if (imgSrc !== FALLBACK_IMG) setImgSrc(FALLBACK_IMG); }} loading="lazy" decoding="async"
              className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300" />
          </Link>
          <div className="flex-1 min-w-0 w-full flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold text-[#0a6b61]">{formatCategoryLabel(product.category, 'Store')}</span>
                {product.rating ? (
                  <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-slate-500">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {product.rating.toFixed(1)}
                  </span>
                ) : null}
              </div>
              <Link to={productUrl} className="block text-sm font-semibold text-slate-800 hover:text-[#0a6b61] transition-colors">
                {product.title}
              </Link>
              <div className="flex items-baseline gap-2 pt-0.5">
                <span className="text-base font-bold text-slate-900">{formatCurrency(product.price)}</span>
                {product.originalPrice && product.originalPrice > product.price && (
                  <span className="text-xs text-slate-600 line-through">{formatCurrency(product.originalPrice)}</span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => toggleSaveProduct(product)} aria-label={`Save ${product.title} to wishlist`} aria-pressed={isSaved}
                className={`p-2 rounded-lg border transition-colors ${isSaved ? 'border-[#0E8478] bg-[#f0faf9] text-[#0a6b61]' : 'border-slate-200 text-slate-600 hover:border-[#0E8478] hover:text-[#0a6b61]'}`}>
                <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-[#0E8478]' : ''}`} />
              </button>
              <button type="button" onClick={() => setQuickViewOpen(true)}
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:border-[#0E8478] hover:text-[#0a6b61] transition-colors">
                Quick View
              </button>
              <button type="button" onClick={handleAdd} disabled={added}
                className="px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors bg-[#0E8478] hover:bg-[#0a6b61] text-white">
                {added ? <><Check className="w-3.5 h-3.5" /> Added</> : <><ShoppingBag className="w-3.5 h-3.5" /> Add to Cart</>}
              </button>
            </div>
          </div>
        </div>
        <StoreProductModal product={product} isOpen={quickViewOpen} onClose={() => setQuickViewOpen(false)} />
      </>
    );
  }

  return (
    <>
      <div className="group bg-white rounded-2xl border border-slate-200/90 hover:border-[#0E8478]/50 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between overflow-hidden">
        <div className="relative aspect-square bg-[#f8fafc] p-4 sm:p-5 overflow-hidden">
          {discountPct > 0 ? (
            <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-md bg-[#0E8478] text-white text-xs font-bold shadow-sm">-{discountPct}%</span>
          ) : product.tag ? (
            <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-md bg-white/95 border border-slate-200 text-slate-700 text-xs font-semibold">{product.tag}</span>
          ) : null}

          <button
            type="button"
            onClick={() => toggleSaveProduct(product)}
            aria-label={`Save ${product.title} to wishlist`} aria-pressed={isSaved}
            className={`absolute top-2.5 right-2.5 z-10 p-1.5 rounded-full border transition-all ${
              isSaved
                ? 'border-[#0E8478] bg-[#f0faf9] text-[#0a6b61]'
                : 'border-slate-200 bg-white/95 text-slate-600 hover:border-[#0E8478] hover:text-[#0a6b61]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-[#0E8478]' : ''}`} />
          </button>

          <Link to={productUrl} className="block w-full h-full">
            <img
              src={imgSrc}
              alt={product.title}
              onError={() => setImgSrc(FALLBACK_IMG)}
              loading="lazy"
              className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
            />
          </Link>

          <button
            type="button"
            onClick={() => setQuickViewOpen(true)}
            className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 px-3 py-1.5 rounded-full bg-white/95 border border-slate-200 hover:border-[#0E8478] text-slate-700 hover:text-[#0a6b61] text-xs font-semibold shadow-sm inline-flex items-center gap-1.5 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 focus:opacity-100 sm:translate-y-1 sm:group-hover:translate-y-0 transition-all whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" /> Quick View
          </button>
        </div>

        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#0a6b61] truncate">
                {formatCategoryLabel(product.category, 'Store')}
              </span>
              {product.rating ? (
                <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-slate-600 shrink-0">
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {product.rating.toFixed(1)}
                </span>
              ) : null}
            </div>
            <Link
              to={productUrl}
              className="block text-sm sm:text-[15px] font-semibold text-slate-800 line-clamp-2 leading-snug hover:text-[#0a6b61] transition-colors min-h-[2.5rem]"
            >
              {product.title}
            </Link>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-baseline gap-2">
              <span className="text-base font-bold text-slate-900">{formatCurrency(product.price)}</span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-xs text-slate-600 line-through">{formatCurrency(product.originalPrice)}</span>
              )}
            </div>
            <button
              type="button"
              onClick={handleAdd}
              disabled={added}
              className={`w-full py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                added
                  ? 'bg-[#0E8478] text-white border border-[#0E8478]'
                  : 'bg-[#f0faf9] text-[#0a6b61] border border-[#0E8478]/25 hover:bg-[#0E8478] hover:text-white hover:border-[#0E8478]'
              }`}
            >
              {added ? <><Check className="w-3.5 h-3.5" /> Added to Cart</> : <><ShoppingBag className="w-3.5 h-3.5" /> Add to Cart</>}
            </button>
          </div>
        </div>
      </div>
      <StoreProductModal product={product} isOpen={quickViewOpen} onClose={() => setQuickViewOpen(false)} />
    </>
  );
};
