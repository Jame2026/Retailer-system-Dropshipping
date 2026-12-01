import React, { useState } from 'react';
import { ProductItem } from './ProductCard.js';
import { useCart } from '../../context/CartContext.js';
import { useSavedProducts } from '../../context/SavedProductsContext.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { ShoppingBag, Trash2, Check, ExternalLink } from 'lucide-react';
import { NavLink } from 'react-router-dom';

export interface SavedProductCardProps {
  product: ProductItem;
}

export const SavedProductCard: React.FC<SavedProductCardProps> = ({ product }) => {
  const { addToCart } = useCart();
  const { removeSavedProduct } = useSavedProducts();
  const [added, setAdded] = useState(false);
  const [imgSrc, setImgSrc] = useState(product.image);

  const handleAdd = () => {
    addToCart(product, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  const productUrl = `/shop/${encodeURIComponent(product.id || product.sku)}`;

  return (
    <div className="group bg-white rounded-xl border border-zinc-200 hover:border-zinc-400 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.985] transition-all duration-200 flex flex-col justify-between overflow-hidden">
      <div className="relative aspect-square w-full bg-zinc-100 overflow-hidden">
        {product.tag && (
          <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded bg-zinc-900 text-white">
            {product.tag}
          </span>
        )}

        <NavLink to={productUrl} className="block w-full h-full">
          <img
            src={imgSrc}
            alt={product.title}
            onError={() => setImgSrc('https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80')}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
          />
        </NavLink>

        <button
          onClick={() => removeSavedProduct(product.id)}
          className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-white/95 hover:bg-rose-50 text-zinc-400 hover:text-rose-600 border border-zinc-200 shadow-2xs flex items-center justify-center transition-colors"
          title="Remove"
          aria-label="Remove"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-4 flex flex-col justify-between flex-1 space-y-3">
        <div>
          <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold block mb-1">
            {product.category || 'General'}
          </span>
          <NavLink to={productUrl} className="text-xs font-semibold text-zinc-900 line-clamp-2 leading-relaxed hover:underline" title={product.title}>
            {product.title}
          </NavLink>
        </div>

        <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
          <div className="flex flex-col font-mono">
            <span className="text-sm font-bold text-zinc-900">{formatCurrency(product.price)}</span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="text-[10px] text-zinc-400 line-through">{formatCurrency(product.originalPrice)}</span>
            )}
          </div>

          <button
            onClick={handleAdd}
            disabled={added}
            className={`px-3 py-1.5 rounded-lg font-semibold text-xs flex items-center gap-1.5 transition-colors ${
              added ? 'bg-emerald-700 text-white' : 'bg-blue-50 hover:bg-emerald-700 text-blue-800 hover:text-white'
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
