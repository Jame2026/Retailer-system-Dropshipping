import React from 'react';
import { NavLink } from 'react-router-dom';
import { useCart } from '../../context/CartContext.js';
import { FREE_SHIPPING_THRESHOLD } from '../../utils/storeOrders.js';
import { STORE_POLICY, POLICY_PAGES } from '../../config/storePolicy.js';
import { useStorefrontMeta } from '../../hooks/useStorefrontMeta.js';

export const StoreFooter: React.FC = () => {
  const { setIsCartOpen, totalItems } = useCart();
  const { data: storeMeta } = useStorefrontMeta();
  const footerCategories = (storeMeta?.categories || []).filter((category) => !!category.id).slice(0, 6);

  return (
    <footer className="w-full bg-neutral text-neutral-content/80 text-[13px]">
      <div className="bg-gradient-to-r from-primary to-[#0a4f47] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-extrabold text-white">Direct shipping with tracking updates</h3>
            <p className="text-sm text-white/80 mt-0.5">
              Free delivery on orders ${FREE_SHIPPING_THRESHOLD}+ with 6-hour order protection.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <NavLink
              to="/shop"
              className="btn btn-secondary rounded-full px-6"
            >
              Browse Shop
            </NavLink>
            <NavLink
              to="/user?tab=orders"
              className="btn btn-outline rounded-full px-6 border-white/60 text-white hover:bg-white hover:text-accent transition-colors hover:border-white"
            >
              Track Order
            </NavLink>
          </div>
        </div>
      </div>

      <div className="bg-neutral">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-8">
          <div className="space-y-2.5">
            <h4 className="font-bold text-white text-sm">Shop</h4>
            <ul className="space-y-2 text-white/70">
              <li><NavLink to="/shop" className="hover:text-accent transition-colors">All Products</NavLink></li>
              <li><NavLink to="/shop?sortBy=newest" className="hover:text-accent transition-colors">New Arrivals</NavLink></li>
              <li><NavLink to="/shop?tag=Trending" className="hover:text-accent transition-colors">Trending</NavLink></li>
              <li><NavLink to="/shop?tag=Popular" className="hover:text-accent transition-colors">Popular</NavLink></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-bold text-white text-sm">Categories</h4>
            <ul className="space-y-2 text-white/70">
              {footerCategories.length > 0 ? footerCategories.map((category) => (
                <li key={category.id}>
                  <NavLink to={`/shop?category=${encodeURIComponent(category.id!)}`} className="hover:text-accent transition-colors">{category.name}</NavLink>
                </li>
              )) : (
                <li><NavLink to="/shop" className="hover:text-accent transition-colors">Browse all products</NavLink></li>
              )}
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-bold text-white text-sm">Help</h4>
            <ul className="space-y-2 text-white/70">
              <li><NavLink to="/user?tab=orders" className="hover:text-accent transition-colors">Order Status</NavLink></li>
              <li><NavLink to="/user?tab=buy-again" className="hover:text-accent transition-colors">Buy Again</NavLink></li>
              <li><NavLink to="/user?tab=saved" className="hover:text-accent transition-colors">Saved Items</NavLink></li>
              <li><NavLink to="/contact" className="hover:text-accent transition-colors">Contact Us</NavLink></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-bold text-white text-sm">Policies</h4>
            <ul className="space-y-2 text-white/70">
              {POLICY_PAGES.map((page) => (
                <li key={page.to}>
                  <NavLink to={page.to} className="hover:text-accent transition-colors">{page.label}</NavLink>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-bold text-white text-sm">Account</h4>
            <ul className="space-y-2 text-white/70">
              <li><NavLink to="/account/login" className="hover:text-accent transition-colors">User Login</NavLink></li>
              <li><NavLink to="/account/login?mode=register" className="hover:text-accent transition-colors">User Register</NavLink></li>
              <li><NavLink to="/user?tab=profile" className="hover:text-accent transition-colors">Account Settings</NavLink></li>
              <li>
                <button type="button" onClick={() => setIsCartOpen(true)} className="hover:text-accent transition-colors cursor-pointer">
                  Cart ({totalItems})
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-white/60">Real payment processing is not enabled yet. Demo checkout is for local development only.</p>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-white/60">
            <span>© {new Date().getFullYear()} {STORE_POLICY.storeName}</span>
            <nav aria-label="Legal" className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <NavLink to="/policies/terms" className="hover:text-accent transition-colors">Terms</NavLink>
              <NavLink to="/policies/privacy" className="hover:text-accent transition-colors">Privacy</NavLink>
              <NavLink to="/policies/refunds" className="hover:text-accent transition-colors">Refunds</NavLink>
              <a href={`mailto:${STORE_POLICY.supportEmail}`} className="hover:text-accent transition-colors">
                {STORE_POLICY.supportEmail}
              </a>
            </nav>
          </div>
        </div>
      </div>
    </footer>
  );
};
