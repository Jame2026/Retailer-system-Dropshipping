import React from 'react';
import { NavLink } from 'react-router-dom';
import { useCart } from '../../context/CartContext.js';
import { FREE_SHIPPING_THRESHOLD } from '../../utils/storeOrders.js';
import { STORE_POLICY, POLICY_PAGES } from '../../config/storePolicy.js';
import { Logo } from '../common/Logo.js';

export const StoreFooter: React.FC = () => {
  const { setIsCartOpen, totalItems } = useCart();

  return (
    <footer className="w-full bg-white text-slate-600 text-xs">
      <div className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Fast, tracked direct shipping</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Free delivery on orders ${FREE_SHIPPING_THRESHOLD}+ with 6-hour order protection.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <NavLink
              to="/shop"
              className="px-4 py-2 rounded-lg bg-[#0E8478] hover:bg-[#0a6b61] text-white font-semibold text-xs transition-colors"
            >
              Browse Shop
            </NavLink>
            <NavLink
              to="/user?tab=orders"
              className="px-4 py-2 rounded-lg border border-slate-300 hover:border-[#0E8478] hover:text-[#0a6b61] text-slate-700 font-semibold text-xs transition-colors"
            >
              Track Order
            </NavLink>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-200 bg-[#F8FAFC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-8">
          <div className="space-y-3">
            <Logo size="md" variant="horizontal" mode="storefront" />
            <p className="max-w-xs text-sm leading-6 text-slate-500">Everyday essentials, clear pricing, and tracked delivery.</p>
          </div>
          <div className="space-y-2.5">
            <h4 className="font-semibold text-slate-900">Shop</h4>
            <ul className="space-y-2 text-sm text-slate-500">
              <li><NavLink to="/shop" className="hover:text-[#0a6b61]">All Products</NavLink></li>
              <li><NavLink to="/shop?sortBy=newest" className="hover:text-[#0a6b61]">New Arrivals</NavLink></li>
              <li><NavLink to="/shop?tag=Trending" className="hover:text-[#0a6b61]">Trending</NavLink></li>
              <li><NavLink to="/shop?tag=Popular" className="hover:text-[#0a6b61]">Popular</NavLink></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-semibold text-slate-900">Categories</h4>
            <ul className="space-y-2 text-sm text-slate-500">
              <li><NavLink to="/shop?category=2FE8A083-5E7B-4179-896D-561EA116F730" className="hover:text-[#0a6b61]">Women&apos;s Clothing</NavLink></li>
              <li><NavLink to="/shop?category=B8302697-CF47-4211-9BD0-DFE8995AEB30" className="hover:text-[#0a6b61]">Men&apos;s Clothing</NavLink></li>
              <li><NavLink to="/shop?category=2837816E-2FEA-4455-845C-6F40C6D70D1E" className="hover:text-[#0a6b61]">Jewelry &amp; Watches</NavLink></li>
              <li><NavLink to="/shop?category=2415A90C-5D7B-4CC7-BA8C-C0949F9FF5D8" className="hover:text-[#0a6b61]">Bags &amp; Shoes</NavLink></li>
              <li><NavLink to="/shop?category=D9E66BF8-4E81-4CAB-A425-AEDEC5FBFBF2" className="hover:text-[#0a6b61]">Consumer Electronics</NavLink></li>
              <li><NavLink to="/shop?category=52FC6CA5-669B-4D0B-B1AC-415675931399" className="hover:text-[#0a6b61]">Home &amp; Garden</NavLink></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-semibold text-slate-900">Help</h4>
            <ul className="space-y-2 text-sm text-slate-500">
              <li><NavLink to="/user?tab=orders" className="hover:text-[#0a6b61]">Order Status</NavLink></li>
              <li><NavLink to="/user?tab=buy-again" className="hover:text-[#0a6b61]">Buy Again</NavLink></li>
              <li><NavLink to="/user?tab=saved" className="hover:text-[#0a6b61]">Saved Items</NavLink></li>
              <li><NavLink to="/contact" className="hover:text-[#0a6b61]">Contact Us</NavLink></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-semibold text-slate-900">Policies</h4>
            <ul className="space-y-2 text-sm text-slate-500">
              {POLICY_PAGES.map((page) => (
                <li key={page.to}>
                  <NavLink to={page.to} className="hover:text-[#0a6b61]">{page.label}</NavLink>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-semibold text-slate-900">Account</h4>
            <ul className="space-y-2 text-sm text-slate-500">
              <li><NavLink to="/account/login" className="hover:text-[#0a6b61]">User Login</NavLink></li>
              <li><NavLink to="/account/login?mode=register" className="hover:text-[#0a6b61]">User Register</NavLink></li>
              <li><NavLink to="/user?tab=profile" className="hover:text-[#0a6b61]">Account Settings</NavLink></li>
              <li>
                <button type="button" onClick={() => setIsCartOpen(true)} className="hover:text-[#0a6b61] cursor-pointer">
                  Cart ({totalItems})
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <span>Ã‚Â© {new Date().getFullYear()} {STORE_POLICY.storeName}</span>
            <nav aria-label="Legal" className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <NavLink to="/policies/terms" className="hover:text-[#0a6b61]">Terms</NavLink>
              <NavLink to="/policies/privacy" className="hover:text-[#0a6b61]">Privacy</NavLink>
              <NavLink to="/policies/refunds" className="hover:text-[#0a6b61]">Refunds</NavLink>
              <a href={`mailto:${STORE_POLICY.supportEmail}`} className="hover:text-[#0a6b61]">
                {STORE_POLICY.supportEmail}
              </a>
            </nav>
          </div>
        </div>
      </div>
    </footer>
  );
};
