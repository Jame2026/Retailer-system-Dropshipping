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
    <footer className="w-full bg-white text-slate-600 text-xs">
      <div className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Direct shipping with tracking updates</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Free delivery on orders ${FREE_SHIPPING_THRESHOLD}+ with 6-hour order protection.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <NavLink
              to="/shop"
              className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white font-semibold text-xs transition-colors"
            >
              Browse Shop
            </NavLink>
            <NavLink
              to="/user?tab=orders"
              className="px-4 py-2 rounded-lg border border-slate-300 hover:border-primary hover:text-primary-dark text-slate-700 font-semibold text-xs transition-colors"
            >
              Track Order
            </NavLink>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-200 bg-[#F8FAFC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-8">
          <div className="space-y-2.5">
            <h4 className="font-semibold text-slate-900">Shop</h4>
            <ul className="space-y-1.5 text-slate-500">
              <li><NavLink to="/shop" className="hover:text-primary-dark">All Products</NavLink></li>
              <li><NavLink to="/shop?sortBy=newest" className="hover:text-primary-dark">New Arrivals</NavLink></li>
              <li><NavLink to="/shop?tag=Trending" className="hover:text-primary-dark">Trending</NavLink></li>
              <li><NavLink to="/shop?tag=Popular" className="hover:text-primary-dark">Popular</NavLink></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-semibold text-slate-900">Categories</h4>
            <ul className="space-y-1.5 text-slate-500">
              {footerCategories.length > 0 ? footerCategories.map((category) => (
                <li key={category.id}>
                  <NavLink to={`/shop?category=${encodeURIComponent(category.id!)}`} className="hover:text-primary-dark">{category.name}</NavLink>
                </li>
              )) : (
                <li><NavLink to="/shop" className="hover:text-primary-dark">Browse all products</NavLink></li>
              )}
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-semibold text-slate-900">Help</h4>
            <ul className="space-y-1.5 text-slate-500">
              <li><NavLink to="/user?tab=orders" className="hover:text-primary-dark">Order Status</NavLink></li>
              <li><NavLink to="/user?tab=buy-again" className="hover:text-primary-dark">Buy Again</NavLink></li>
              <li><NavLink to="/user?tab=saved" className="hover:text-primary-dark">Saved Items</NavLink></li>
              <li><NavLink to="/contact" className="hover:text-primary-dark">Contact Us</NavLink></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-semibold text-slate-900">Policies</h4>
            <ul className="space-y-1.5 text-slate-500">
              {POLICY_PAGES.map((page) => (
                <li key={page.to}>
                  <NavLink to={page.to} className="hover:text-primary-dark">{page.label}</NavLink>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-semibold text-slate-900">Account</h4>
            <ul className="space-y-1.5 text-slate-500">
              <li><NavLink to="/account/login" className="hover:text-primary-dark">User Login</NavLink></li>
              <li><NavLink to="/account/login?mode=register" className="hover:text-primary-dark">User Register</NavLink></li>
              <li><NavLink to="/user?tab=profile" className="hover:text-primary-dark">Account Settings</NavLink></li>
              <li>
                <button type="button" onClick={() => setIsCartOpen(true)} className="hover:text-primary-dark cursor-pointer">
                  Cart ({totalItems})
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-slate-500">Real payment processing is not enabled yet. Demo checkout is for local development only.</p>
          </div>
        </div>

        <div className="border-t border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <span>© {new Date().getFullYear()} {STORE_POLICY.storeName}</span>
            <nav aria-label="Legal" className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <NavLink to="/policies/terms" className="hover:text-primary-dark">Terms</NavLink>
              <NavLink to="/policies/privacy" className="hover:text-primary-dark">Privacy</NavLink>
              <NavLink to="/policies/refunds" className="hover:text-primary-dark">Refunds</NavLink>
              <a href={`mailto:${STORE_POLICY.supportEmail}`} className="hover:text-primary-dark">
                {STORE_POLICY.supportEmail}
              </a>
            </nav>
          </div>
        </div>
      </div>
    </footer>
  );
};
