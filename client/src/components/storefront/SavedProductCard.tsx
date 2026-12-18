import React, { useEffect, useState } from 'react';
import { ProductItem } from './ProductCard.js';
import { useCart } from '../../context/CartContext.js';
import { useSavedProducts } from '../../context/SavedProductsContext.js';
import { formatCurrency, formatCategoryLabel } from '../../utils/formatCurrency.js';
import { buildCartPayload } from '../../utils/storeOrders.js';
import { ShoppingBag, Trash2, Check } from 'lucide-react';
import { NavLink } from 'react-router-dom';

export interface SavedProductCardProps {
  product: ProductItem;
}

const FALLBACK_IMG = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80';

export const SavedProductCard: React.FC<SavedProductCardProps> = ({ product }) => {
  const { addToCart } = useCart();
  const { removeSavedProduct } = useSavedProducts();
  const [added, setAdded] = useState(false);
  const [imgSrc, setImgSrc] = useState(product.image || FALLBACK_IMG);

  useEffect(() => {
    setImgSrc(product.image || FALLBACK_IMG);
  }, [product.image]);

  const handleAdd = () => {
    addToCart(buildCartPayload(product), 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  const productUrl = `/shop/${encodeURIComponent(product.id || product.sku)}`;

  return (
    <div className="group bg-white rounded-xl border border-slate-200 hover:border-primary/60 hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden">
      <div className="relative aspect-square w-full bg-slate-50/70 p-4 overflow-hidden">
        {product.tag && (
          <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider rounded bg-primary-tint border border-primary/25 text-primary-dark">
            {product.tag}
          </span>
        )}

        <NavLink to={productUrl} className="block w-full h-full">
          <img
            src={imgSrc}
            alt={product.title}
            onError={() => { if (imgSrc !== FALLBACK_IMG) setImgSrc(FALLBACK_IMG); }}
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
        </NavLink>

        <button
          type="button"
          onClick={() => removeSavedProduct(product.id || product.sku)}
          className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-white/95 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 shadow-sm flex items-center justify-center transition-colors"
          title="Remove"
          aria-label="Remove saved product"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-4 flex flex-col justify-between flex-1 space-y-3">
        <div>
          <span className="text-xs uppercase tracking-wider text-primary-dark font-semibold block mb-1 truncate">
            {formatCategoryLabel(product.category, 'General')}
          </span>
          <NavLink to={productUrl} className="text-xs font-semibold text-slate-900 line-clamp-2 leading-relaxed hover:text-primary-dark transition-colors" title={product.title}>
            {product.title}
          </NavLink>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="flex flex-col font-mono">
            <span className="text-sm font-bold text-slate-900">{formatCurrency(product.price)}</span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="text-xs text-slate-600 line-through">{formatCurrency(product.originalPrice)}</span>
            )}
          </div>

          <button
            type="button"
            onClick={handleAdd}
            disabled={added}
            className={`px-3 py-1.5 rounded-lg font-semibold text-xs flex items-center gap-1.5 transition-colors ${
              added ? 'bg-primary text-on-primary' : 'bg-primary-tint hover:bg-primary text-primary-dark hover:text-on-primary'
            }`}
          >
            {added ? (
              <>
                <Check className="w-3.5 h-3.5 stroke-[3]" /> Added
              </>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5" /> Add
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
