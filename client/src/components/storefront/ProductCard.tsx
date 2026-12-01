import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext.js';
import { useSavedProducts } from '../../context/SavedProductsContext.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { ShoppingBag, Eye, Heart, Check, Star } from 'lucide-react';
import { StoreProductModal } from './StoreProductModal.js';

export interface ProductVariantOption {
  vid: string;
  name: string;
  sku: string;
  price: number;
  image?: string;
  inventory?: number;
  color?: string;
  size?: string;
  attributes?: Record<string, string>;
}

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
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { isProductSaved, toggleSaveProduct } = useSavedProducts();
  const [added, setAdded] = useState(false);
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [imgSrc, setImgSrc] = useState(product.image);

  useEffect(() => { setImgSrc(product.image); }, [product.image]);

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    addToCart(product, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  const isSaved = isProductSaved(product.id || product.sku);
  const pct = product.originalPrice && product.originalPrice > product.price
    ? Math.round((1 - product.price / product.originalPrice) * 100) : 0;

  if (viewMode === 'list') {
    return (
      <>
        <div onClick={() => navigate(`/shop/${product.id}`)}
          className="cursor-pointer group bg-white rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-sm transition-all flex flex-col sm:flex-row items-center gap-4 p-4">
          <div className="relative w-full sm:w-40 h-40 rounded-lg overflow-hidden bg-slate-100 shrink-0">
            {pct > 0 && <span className="absolute top-2 left-2 z-10 px-1.5 py-0.5 bg-red-500 text-white text-[10px] font-bold rounded">-{pct}%</span>}
            <img src={imgSrc} alt={product.title} onError={() => setImgSrc(FALLBACK_IMG)} loading="lazy"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
          </div>
          <div className="flex-1 min-w-0 w-full flex flex-col justify-between gap-3">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-[#0E8478] font-semibold">{product.category}</span>
              <h4 className="text-sm font-semibold text-slate-900 mt-0.5 group-hover:text-[#0E8478] transition-colors">{product.title}</h4>
              <div className="flex items-center gap-1 mt-1">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                <span className="text-[11px] text-slate-400">{(product.rating || 4.8).toFixed(1)}</span>
              </div>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <div>
                <span className="text-base font-bold text-slate-900">{formatCurrency(product.price)}</span>
                {pct > 0 && <span className="ml-2 text-xs text-slate-400 line-through">{formatCurrency(product.originalPrice!)}</span>}
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={(e) => { e.stopPropagation(); toggleSaveProduct(product); }}
                  className={`p-2 rounded-lg border transition-colors ${isSaved ? 'border-red-200 bg-red-50 text-red-500' : 'border-slate-200 text-slate-400 hover:text-red-500'}`}>
                  <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-red-500' : ''}`} />
                </button>
                <button type="button" onClick={handleAdd} disabled={added}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${added ? 'bg-slate-100 text-slate-600' : 'bg-[#0E8478] hover:bg-[#0a6b61] text-white'}`}>
                  {added ? <><Check className="w-3.5 h-3.5" /> Added</> : <><ShoppingBag className="w-3.5 h-3.5" /> Add to Cart</>}
                </button>
              </div>
            </div>
          </div>
        </div>
        <StoreProductModal product={product} isOpen={quickViewOpen} onClose={() => setQuickViewOpen(false)} />
      </>
    );
  }

  return (
    <>
      <div onClick={() => navigate(`/shop/${product.id}`)}
        className="cursor-pointer group bg-white rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-md transition-all duration-200 flex flex-col overflow-hidden">
        <div className="relative aspect-square bg-slate-100 overflow-hidden">
          <button type="button" onClick={(e) => { e.stopPropagation(); toggleSaveProduct(product); }}
            className={`absolute top-2 left-2 z-10 p-1.5 rounded-full shadow-sm transition-colors ${isSaved ? 'bg-red-500 text-white' : 'bg-white/90 text-slate-400 hover:text-red-500'}`}>
            <Heart className={`w-3 h-3 ${isSaved ? 'fill-white stroke-white' : ''}`} />
          </button>
          {pct > 0 && (
            <div className="absolute top-2 right-2 z-10 px-1.5 py-0.5 bg-red-500 text-white text-[10px] font-bold rounded">
              -{pct}%
            </div>
          )}
          <img src={imgSrc} alt={product.title} onError={() => setImgSrc(FALLBACK_IMG)} loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
          <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-center pb-3 pointer-events-none">
            <button type="button" onClick={(e) => { e.stopPropagation(); setQuickViewOpen(true); }}
              className="pointer-events-auto px-3 py-1.5 rounded-lg bg-white border border-slate-200 shadow text-xs font-semibold text-slate-800 hover:text-[#0E8478] hover:border-[#0E8478] flex items-center gap-1.5 translate-y-2 group-hover:translate-y-0 transition-transform duration-200">
              <Eye className="w-3.5 h-3.5" /> Quick View
            </button>
          </div>
        </div>

        <div className="p-3 flex flex-col gap-2.5">
          <div>
            <span className="text-[10px] uppercase tracking-wider text-[#0E8478] font-semibold">{product.category}</span>
            <h4 className="text-xs font-medium text-slate-800 line-clamp-2 mt-0.5 leading-relaxed">{product.title}</h4>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-sm font-bold text-slate-900">{formatCurrency(product.price)}</span>
              {pct > 0 && <span className="block text-[10px] text-slate-400 line-through">{formatCurrency(product.originalPrice!)}</span>}
            </div>
            <div className="flex items-center gap-1 text-[10px] text-slate-400 shrink-0">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              {(product.rating || 4.8).toFixed(1)}
            </div>
          </div>
          <button type="button" onClick={handleAdd} disabled={added}
            className={`w-full py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${added ? 'bg-slate-100 text-slate-600' : 'bg-[#0E8478] hover:bg-[#0a6b61] text-white'}`}>
            {added ? <><Check className="w-3.5 h-3.5" /> Added to Cart</> : <><ShoppingBag className="w-3.5 h-3.5" /> Add to Cart</>}
          </button>
        </div>
      </div>
      <StoreProductModal product={product} isOpen={quickViewOpen} onClose={() => setQuickViewOpen(false)} />
    </>
  );
};
