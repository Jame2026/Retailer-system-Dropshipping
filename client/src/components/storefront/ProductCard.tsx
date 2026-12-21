import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext.js';
import { useSavedProducts } from '../../context/SavedProductsContext.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { areAllVariantsOutOfStock } from '../../utils/productAvailability.js';
import { buildCartPayload } from '../../utils/storeOrders.js';
import { ShoppingBag, Heart, Check } from 'lucide-react';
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

const FALLBACK_IMG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" fill="none">' +
      '<rect width="240" height="240" fill="#F1F5F7"/>' +
      '<rect x="64" y="56" width="112" height="128" rx="12" stroke="#94A3B8" stroke-width="6"/>' +
      '<path d="M92 84a28 28 0 0 1 56 0" stroke="#94A3B8" stroke-width="6" stroke-linecap="round"/>' +
      '</svg>'
  );

export const ProductCard: React.FC<ProductCardProps> = ({ product, viewMode = 'grid' }) => {
  const { addToCart } = useCart();
  const { isProductSaved, toggleSaveProduct } = useSavedProducts();
  const [added, setAdded] = useState(false);
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [imgSrc, setImgSrc] = useState(product.image || FALLBACK_IMG);

  useEffect(() => { setImgSrc(product.image || FALLBACK_IMG); }, [product.image]);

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

  const actionLabel = allVariantsOutOfStock
    ? 'Out of Stock'
    : added
    ? <><Check className="w-4 h-4" aria-hidden="true" /> Added</>
    : <><ShoppingBag className="w-4 h-4" aria-hidden="true" /> Add to Cart</>;

  const actionBtnCls = `min-h-[44px] rounded-pill text-ds-body font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${
    allVariantsOutOfStock
      ? 'bg-surface text-muted border border-line'
      : 'bg-primary text-white hover:bg-primary-dark active:bg-ink'
  }`;

  const saveBtnCls = `inline-flex items-center justify-center w-11 h-11 rounded-pill border transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 ${
    isSaved
      ? 'border-primary bg-primary-tint text-primary-dark'
      : 'border-line bg-card/95 text-muted hover:border-primary hover:text-primary-dark'
  }`;

  if (viewMode === 'list') {
    return (
      <>
        <article className="bg-card rounded-card border border-line hover:border-primary/40 shadow-card hover:shadow-card-hover transition-all duration-200 ease-out flex flex-col sm:flex-row items-center gap-4 p-4">
          <Link to={productUrl} className="relative w-full sm:w-40 h-40 rounded-input bg-card border border-line/60 p-2 overflow-hidden shrink-0 block">
            {discountPct > 0 && (
              <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-input bg-sale text-white text-ds-caption font-bold">
                -{discountPct}%
              </span>
            )}
            <img src={imgSrc} alt={product.title} onError={() => setImgSrc(FALLBACK_IMG)} loading="lazy"
              className="w-full h-full object-contain" />
          </Link>
          <div className="flex-1 min-w-0 w-full flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <Link to={productUrl} className="block text-ds-body font-medium text-body-strong line-clamp-2 hover:text-primary-dark transition-colors duration-150 ease-out">
                {product.title}
              </Link>
              <div className="flex items-baseline gap-2">
                <span className="text-ds-subhead font-bold text-ink tabular-nums">{formatCurrency(product.price)}</span>
                {discountPct > 0 && product.originalPrice && (
                  <span className="text-ds-caption text-muted line-through tabular-nums">{formatCurrency(product.originalPrice)}</span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => toggleSaveProduct(product)} aria-label="Save product" aria-pressed={isSaved} className={saveBtnCls}>
                <Heart className={`w-4 h-4 ${isSaved ? 'fill-primary' : ''}`} aria-hidden="true" />
              </button>
              <button type="button" onClick={handleAdd} disabled={added || allVariantsOutOfStock} className={`px-5 ${actionBtnCls}`}>
                {actionLabel}
              </button>
            </div>
          </div>
        </article>
        <StoreProductModal product={product} isOpen={quickViewOpen} onClose={() => setQuickViewOpen(false)} />
      </>
    );
  }

  return (
    <>
      <article className="group bg-card rounded-card border border-line hover:border-primary/40 shadow-card hover:shadow-card-hover transition-all duration-200 ease-out flex flex-col justify-between overflow-hidden">
        <div className="relative aspect-square bg-card p-3 border-b border-line/60 overflow-hidden">
          {discountPct > 0 && (
            <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-input bg-sale text-white text-ds-caption font-bold">
              -{discountPct}%
            </span>
          )}
          <button
            type="button"
            onClick={() => toggleSaveProduct(product)}
            aria-label="Save product"
            aria-pressed={isSaved}
            className={`absolute top-2 right-2 z-10 ${saveBtnCls}`}
          >
            <Heart className={`w-4 h-4 ${isSaved ? 'fill-primary' : ''}`} aria-hidden="true" />
          </button>
          <Link to={productUrl} className="block w-full h-full">
            <img
              src={imgSrc}
              alt={product.title}
              onError={() => setImgSrc(FALLBACK_IMG)}
              loading="lazy"
              className="w-full h-full object-contain transition-transform duration-200 ease-out group-hover:scale-[1.03]"
            />
          </Link>
        </div>

        <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
          <Link
            to={productUrl}
            className="block text-ds-body font-medium text-body-strong line-clamp-2 leading-snug hover:text-primary-dark transition-colors duration-150 ease-out min-h-[2.5rem]"
          >
            {product.title}
          </Link>
          <div className="space-y-2.5">
            <div className="flex items-baseline gap-2">
              <span className="text-ds-subhead font-bold text-ink tabular-nums">{formatCurrency(product.price)}</span>
              {discountPct > 0 && product.originalPrice && (
                <span className="text-ds-caption text-muted line-through tabular-nums">{formatCurrency(product.originalPrice)}</span>
              )}
            </div>
            <button type="button" onClick={handleAdd} disabled={added || allVariantsOutOfStock} className={`w-full ${actionBtnCls}`}>
              {actionLabel}
            </button>
          </div>
        </div>
      </article>
      <StoreProductModal product={product} isOpen={quickViewOpen} onClose={() => setQuickViewOpen(false)} />
    </>
  );
};
