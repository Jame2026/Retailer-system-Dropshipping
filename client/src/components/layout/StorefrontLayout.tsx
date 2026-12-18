import React from 'react';
import { Outlet } from 'react-router-dom';
import { StoreHeader } from '../storefront/StoreHeader.js';
import { StoreFooter } from '../storefront/StoreFooter.js';
import { CartDrawer } from '../storefront/CartDrawer.js';
import { FloatingActions } from '../storefront/FloatingActions.js';

/** The only place the store header, footer and cart render; pages must not add their own. */
export const StorefrontLayout: React.FC = () => (
  <div className="min-h-screen bg-surface flex flex-col font-['Plus_Jakarta_Sans',sans-serif] text-slate-900">
    <StoreHeader />
    <Outlet />
    <StoreFooter />
    <CartDrawer />
    <FloatingActions />
  </div>
);
