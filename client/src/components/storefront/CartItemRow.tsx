import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { Trash2, Plus, Minus } from 'lucide-react';
import { CartItem } from '../../context/CartContext.js';

export interface CartItemRowProps {
  item: CartItem;
  onUpdateQuantity: (id: string, qty: number, variantId?: string) => void;
  onRemove: (id: string, variantId?: string) => void;
  onNavigate?: () => void;
}

const FALLBACK_IMG = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&q=80';

export const CartItemRow: React.FC<CartItemRowProps> = ({ item, onUpdateQuantity, onRemove, onNavigate }) => {
  const [imgSrc, setImgSrc] = useState(item.image || FALLBACK_IMG);

  useEffect(() => {
    setImgSrc(item.image || FALLBACK_IMG);
  }, [item.image]);

  return (
    <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
      <Link to={`/shop/${item.id}`} onClick={onNavigate} className="shrink-0">
        <img
          src={imgSrc}
          alt={item.title}
          onError={() => setImgSrc(FALLBACK_IMG)}
          className="w-14 h-14 rounded-lg object-contain bg-white border border-slate-200 p-1"
        />
      </Link>
      <div className="flex-1 min-w-0">
        <Link
          to={`/shop/${item.id}`}
          onClick={onNavigate}
          className="text-xs font-semibold text-slate-900 hover:text-primary-dark line-clamp-2 leading-snug transition-colors"
        >
          {item.title}
        </Link>
        {item.variantName && (
          <p className="text-xs text-primary-dark font-medium mt-0.5 truncate">{item.variantName}</p>
        )}
        <div className="flex items-baseline gap-2 mt-1">
          <span className="text-sm font-bold text-slate-900">{formatCurrency(item.price * item.quantity)}</span>
          {item.quantity > 1 && (
            <span className="text-xs text-slate-600">({formatCurrency(item.price)} ea)</span>
          )}
        </div>
      </div>
      <div className="flex flex-col items-end gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onRemove(item.id, item.variantId)}
          aria-label={`Remove ${item.title}`}
          className="text-slate-600 hover:text-rose-600 transition-colors p-1"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs">
          <button
            type="button"
            onClick={() => onUpdateQuantity(item.id, item.quantity - 1, item.variantId)}
            aria-label={`Decrease quantity of ${item.title}`}
            className="text-slate-500 hover:text-primary-dark transition-colors"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span className="font-bold text-slate-800 min-w-[1rem] text-center">{item.quantity}</span>
          <button
            type="button"
            onClick={() => onUpdateQuantity(item.id, item.quantity + 1, item.variantId)}
            aria-label={`Increase quantity of ${item.title}`}
            className="text-slate-500 hover:text-primary-dark transition-colors"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
