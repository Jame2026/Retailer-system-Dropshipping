import React from 'react';
import { ShoppingBag, Trash2, ArrowRight } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useCart } from '../../context/CartContext.js';

export interface UserPortalHeaderProps {
  totalSaved: number;
  totalCartItems: number;
  userName?: string;
  onMoveAllToCart: () => void;
  onClearAllSaved: () => void;
}

export const UserPortalHeader: React.FC<UserPortalHeaderProps> = ({
  totalSaved,
  totalCartItems,
  userName,
  onMoveAllToCart,
  onClearAllSaved,
}) => {
  const { setIsCartOpen } = useCart();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          {userName ? `Hi, ${userName}` : 'My Orders & Saved'}
        </h1>
        <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
          <span>{totalSaved} saved</span>
          <span>·</span>
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="hover:text-[#0a6b61] underline-offset-2 hover:underline font-medium"
          >
            {totalCartItems} in cart
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {totalSaved > 0 && (
          <>
            <button
              type="button"
              onClick={onMoveAllToCart}
              className="px-3.5 py-2 rounded-lg bg-[#0E8478] hover:bg-[#0a6b61] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5" /> Add All to Cart
            </button>
            <button
              type="button"
              onClick={onClearAllSaved}
              className="px-3 py-2 rounded-lg bg-white border border-slate-200 hover:border-rose-300 text-rose-600 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear
            </button>
          </>
        )}
        <NavLink
          to="/shop"
          className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:border-[#0E8478] text-slate-700 hover:text-[#0a6b61] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
        >
          <span>Shop</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </NavLink>
      </div>
    </div>
  );
};
