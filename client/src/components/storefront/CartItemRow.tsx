import React from 'react';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { Trash2, Plus, Minus } from 'lucide-react';
import { CartItem } from '../../context/CartContext.js';

export interface CartItemRowProps {
  item: CartItem;
  onUpdateQuantity: (id: string, qty: number, variantId?: string) => void;
  onRemove: (id: string, variantId?: string) => void;
}

export const CartItemRow: React.FC<CartItemRowProps> = ({ item, onUpdateQuantity, onRemove }) => (
  <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
    <img src={item.image} alt={item.title}
      className="w-14 h-14 rounded-lg object-contain bg-white border border-slate-200 p-1 shrink-0" />
    <div className="flex-1 min-w-0">
      <p className="text-xs font-semibold text-slate-900 line-clamp-2 leading-snug">{item.title}</p>
      {item.variantName && (
        <p className="text-[11px] text-[#0E8478] font-medium mt-0.5">{item.variantName}</p>
      )}
      <p className="text-sm font-bold text-slate-900 mt-1">{formatCurrency(item.price)}</p>
    </div>
    <div className="flex flex-col items-end gap-2 shrink-0">
      <button type="button" onClick={() => onRemove(item.id, item.variantId)}
        className="text-slate-400 hover:text-red-500 transition-colors p-1">
        <Trash2 className="w-3.5 h-3.5" />
      </button>
      <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs">
        <button type="button" onClick={() => onUpdateQuantity(item.id, item.quantity - 1, item.variantId)}
          className="text-slate-400 hover:text-slate-900 transition-colors">
          <Minus className="w-3 h-3" />
        </button>
        <span className="font-bold text-slate-800 min-w-[1rem] text-center">{item.quantity}</span>
        <button type="button" onClick={() => onUpdateQuantity(item.id, item.quantity + 1, item.variantId)}
          className="text-slate-400 hover:text-slate-900 transition-colors">
          <Plus className="w-3 h-3" />
        </button>
      </div>
    </div>
  </div>
);
