import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext.js';
import { useSavedProducts } from '../../context/SavedProductsContext.js';
import { formatCurrency, formatCategoryLabel } from '../../utils/formatCurrency.js';
import { areAllVariantsOutOfStock } from '../../utils/productAvailability.js';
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

const FALLBACK_IMG = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80';

export const ProductCard: React.FC<ProductCardProps> = ({ product, viewMode = 'grid' }) => {
  const { addToCart } = useCart();
  const { isProductSaved, toggleSaveProduct } = useSavedProducts();
  const [added, setAdded] = useState(false);
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [imgSrc, setImgSrc] = useState(product.image);

  useEffect(() => { setImgSrc(product.image); }, [product.image]);

  const allVariantsOutOfStock = areAllVariantsOutOfStock(product.variants);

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
        <div className="group bg-white rounded-xl border border-slate-200 hover:border-primary/60 hover:shadow-md transition-all duration-200 flex flex-col sm:flex-row items-center gap-5 p-4">
          <Link to={productUrl} className="relative w-full sm:w-40 h-40 rounded-lg bg-slate-50/70 p-2 overflow-hidden shrink-0 block">
            {discountPct > 0 && (
              <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded bg-primary text-white text-xs font-bold">
                -{discountPct}%
              </span>
            )}
            <img src={imgSrc} alt={product.title} onError={() => setImgSrc(FALLBACK_IMG)} loading="lazy"
              className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300" />
          </Link>
          <div className="flex-1 min-w-0 w-full flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold text-primary-dark">{formatCategoryLabel(product.category, 'Store')}</span>
                {product.rating ? (
                  <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-slate-500">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {product.rating.toFixed(1)}
                  </span>
                ) : null}
              </div>
              <Link to={productUrl} className="block text-sm font-semibold text-slate-800 hover:text-primary-dark transition-colors">
                {product.title}
              </Link>
              <div className="flex items-baseline gap-2 pt-0.5">
                <span className="text-lg font-extrabold text-primary-dark">{formatCurrency(product.price)}</span>
                {product.originalPrice && product.originalPrice > product.price && (
                  <span className="text-xs text-slate-600 line-through">{formatCurrency(product.originalPrice)}</span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => toggleSaveProduct(product)} aria-label="Save product"
                className={`p-2 rounded-lg border transition-colors ${isSaved ? 'border-primary bg-primary-tint text-primary-dark' : 'border-slate-200 text-slate-600 hover:border-primary hover:text-primary-dark'}`}>
                <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-primary' : ''}`} />
              </button>
              <button type="button" onClick={() => setQuickViewOpen(true)}
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:border-primary hover:text-primary-dark transition-colors">
                Quick View
              </button>
              <button type="button" onClick={handleAdd} disabled={added || allVariantsOutOfStock}
                className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${allVariantsOutOfStock ? 'bg-slate-100 text-slate-500 border border-slate-200' : 'bg-primary hover:bg-primary-dark text-white'}`}>
                {allVariantsOutOfStock ? 'Out of Stock' : added ? <><Check className="w-3.5 h-3.5" /> Added</> : <><ShoppingBag className="w-3.5 h-3.5" /> Add to Cart</>}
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
      <div className="group bg-white rounded-box border border-base-300 hover:border-primary/40 shadow-card hover:shadow-card-hover hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden">
        <div className="relative aspect-square bg-base-200/60 p-4 overflow-hidden">
          {discountPct > 0 ? (
            <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-full bg-secondary text-secondary-content text-xs font-extrabold shadow-sm">-{discountPct}%</span>
          ) : product.tag ? (
            <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-md bg-white/95 border border-slate-200 text-slate-700 text-xs font-semibold">{product.tag}</span>
          ) : null}

          <button
            type="button"
            onClick={() => toggleSaveProduct(product)}
            aria-label="Save product"
            className={`absolute top-2.5 right-2.5 z-10 p-1.5 rounded-full border transition-all ${
              isSaved
                ? 'border-primary bg-primary-tint text-primary-dark'
                : 'border-slate-200 bg-white/95 text-slate-600 hover:border-primary hover:text-primary-dark'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-primary' : ''}`} />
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
            className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 px-3 py-1.5 rounded-full bg-white/95 border border-slate-200 hover:border-primary text-slate-700 hover:text-primary-dark text-xs font-semibold shadow-sm inline-flex items-center gap-1.5 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 focus:opacity-100 sm:translate-y-1 sm:group-hover:translate-y-0 transition-all whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" /> Quick View
          </button>
        </div>

        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-primary-dark truncate">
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
              className="block text-sm font-medium text-slate-800 line-clamp-2 leading-snug hover:text-primary-dark transition-colors min-h-[2.5rem]"
            >
              {product.title}
            </Link>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-extrabold text-primary-dark">{formatCurrency(product.price)}</span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-xs text-slate-600 line-through">{formatCurrency(product.originalPrice)}</span>
              )}
            </div>
            <button
              type="button"
              onClick={handleAdd}
              disabled={added || allVariantsOutOfStock}
              className={`w-full py-2.5 rounded-full text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                added
                  ? 'bg-primary text-white border border-primary'
                  : allVariantsOutOfStock
                  ? 'bg-slate-100 text-slate-500 border border-slate-200'
                  : 'bg-primary text-white border border-primary hover:bg-primary-dark shadow-sm hover:shadow-md active:scale-[0.98]'
              }`}
            >
              {allVariantsOutOfStock ? 'Out of Stock' : added ? <><Check className="w-3.5 h-3.5" /> Added to Cart</> : <><ShoppingBag className="w-3.5 h-3.5" /> Add to Cart</>}
            </button>
          </div>
        </div>
      </div>
      <StoreProductModal product={product} isOpen={quickViewOpen} onClose={() => setQuickViewOpen(false)} />
    </>
  );
};
