import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Heart, Home, LayoutGrid, ShoppingCart, User } from 'lucide-react';
import { useCart } from '../../context/CartContext.js';
import { useSavedProducts } from '../../context/SavedProductsContext.js';
import { useAuth } from '../../context/AuthContext.js';

const base = 'relative flex flex-col items-center justify-center gap-0.5 flex-1 py-2 text-[11px] font-semibold transition-colors';
const count = 'absolute top-1 left-1/2 ml-2 min-w-[16px] h-4 px-1 rounded-full bg-sale text-white text-[10px] font-bold flex items-center justify-center';

/** Phone-only tab bar with the five actions shoppers use most. Hidden from md up. */
export const StoreBottomNav: React.FC = () => {
  const { totalItems, setIsCartOpen } = useCart();
  const { totalSaved } = useSavedProducts();
  const { isAuthenticated } = useAuth();
  const { pathname } = useLocation();
  const tone = (on: boolean) => (on ? 'text-primary-dark' : 'text-muted hover:text-primary-dark');

  return (
    <nav aria-label="Quick navigation" className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-base-300 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(15,61,62,0.08)]">
      <div className="flex max-w-lg mx-auto">
        <NavLink to="/" end className={`${base} ${tone(pathname === '/')}`}>
          <Home className="w-5 h-5" aria-hidden="true" /> Home
        </NavLink>
        <NavLink to="/shop" className={`${base} ${tone(pathname.startsWith('/shop'))}`}>
          <LayoutGrid className="w-5 h-5" aria-hidden="true" /> Shop
        </NavLink>        <NavLink to="/user?tab=saved" className={`${base} ${tone(false)}`}>
          <Heart className="w-5 h-5" aria-hidden="true" /> Saved
          {totalSaved > 0 && <span className={count}>{totalSaved}</span>}
        </NavLink>
        <button type="button" onClick={() => setIsCartOpen(true)} className={`${base} ${tone(false)}`}>
          <ShoppingCart className="w-5 h-5" aria-hidden="true" /> Cart
          {totalItems > 0 && <span className={count}>{totalItems}</span>}
        </button>
        <NavLink to={isAuthenticated ? '/user' : '/account/login'} className={`${base} ${tone(pathname === '/user' || pathname.startsWith('/account'))}`}>
          <User className="w-5 h-5" aria-hidden="true" /> Account
        </NavLink>
      </div>
    </nav>
  );
};