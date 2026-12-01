import React from 'react';
import { NavLink } from 'react-router-dom';
import { ShieldCheck, ShoppingBag, ArrowUp } from 'lucide-react';
import { Logo } from '../common/Logo.js';
import { useCart } from '../../context/CartContext.js';

export const StoreFooter: React.FC = () => {
  const { setIsCartOpen, totalItems } = useCart();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="w-full bg-slate-900 text-slate-400 border-t border-slate-800 text-xs">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-12 grid grid-cols-2 md:grid-cols-4 gap-8">
        <div className="col-span-2 md:col-span-1 space-y-3">
          <NavLink to="/" className="inline-block hover:opacity-90 transition-opacity">
            <Logo size="md" mode="storefront" inverted />
          </NavLink>
          <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
            Everyday essentials sourced direct with tracked delivery.
          </p>
          <div className="inline-flex items-center gap-1.5 text-[11px] text-[#0E8478] font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>6-Hour Order Protection</span>
          </div>
        </div>

        <div className="space-y-2.5">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-white">Shop</h4>
          <ul className="space-y-2">
            <li><NavLink to="/shop" className="hover:text-white transition-colors">All Products</NavLink></li>
            <li><NavLink to="/shop?sortBy=newest" className="hover:text-white transition-colors">New Arrivals</NavLink></li>
            <li><NavLink to="/shop?tag=Trending" className="hover:text-white transition-colors">Trending</NavLink></li>
            <li><NavLink to="/shop?tag=Popular" className="hover:text-white transition-colors">Popular</NavLink></li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-white">Categories</h4>
          <ul className="space-y-2">
            <li><NavLink to="/shop?category=2FE8A083-5E7B-4179-896D-561EA116F730" className="hover:text-white transition-colors">Women&apos;s Clothing</NavLink></li>
            <li><NavLink to="/shop?category=B8302697-CF47-4211-9BD0-DFE8995AEB30" className="hover:text-white transition-colors">Men&apos;s Clothing</NavLink></li>
            <li><NavLink to="/shop?category=2837816E-2FEA-4455-845C-6F40C6D70D1E" className="hover:text-white transition-colors">Jewelry &amp; Watches</NavLink></li>
            <li><NavLink to="/shop?category=D9E66BF8-4E81-4CAB-A425-AEDEC5FBFBF2" className="hover:text-white transition-colors">Electronics</NavLink></li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-white">Account &amp; Orders</h4>
          <ul className="space-y-2">
            <li><NavLink to="/user?tab=orders" className="hover:text-white transition-colors">Track My Orders</NavLink></li>
            <li><NavLink to="/user?tab=buy-again" className="hover:text-white transition-colors">Buy Again</NavLink></li>
            <li><NavLink to="/user" className="hover:text-white transition-colors">Saved Wishlist</NavLink></li>
            <li>
              <button
                type="button"
                onClick={() => setIsCartOpen(true)}
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Shopping Cart ({totalItems})</span>
              </button>
            </li>
            <li><NavLink to="/account/login" className="hover:text-white transition-colors">Sign In</NavLink></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-zinc-800/80">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3 text-[11px] text-zinc-500">
          <span>© 2026 VOISEN Direct Store.</span>
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1 hover:text-white transition-colors cursor-pointer"
          >
            <span>Back to top</span>
            <ArrowUp className="w-3 h-3" />
          </button>
        </div>
      </div>
    </footer>
  );
};
