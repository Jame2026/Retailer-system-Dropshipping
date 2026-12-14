import React, { createContext, useContext } from 'react';
import { Outlet } from 'react-router-dom';
import { StoreHeader } from '../storefront/StoreHeader.js';
import { StoreFooter } from '../storefront/StoreFooter.js';
import { CartDrawer } from '../storefront/CartDrawer.js';
import { FloatingActions } from '../storefront/FloatingActions.js';
import { StoreBottomNav } from '../storefront/StoreBottomNav.js';

interface StorefrontLayoutContextValue {
  isInsideStorefrontLayout: boolean;
}

export const StorefrontLayoutContext = createContext<StorefrontLayoutContextValue>({
  isInsideStorefrontLayout: false,
});

export const useStorefrontLayout = () => useContext(StorefrontLayoutContext);

export const StorefrontLayout: React.FC = () => (
  <StorefrontLayoutContext.Provider value={{ isInsideStorefrontLayout: true }}>
    <div data-theme="dropship" className="min-h-screen bg-base-200 flex flex-col pb-16 md:pb-0 text-slate-900">
      <StoreHeader />
      <Outlet />
      <StoreFooter />
      <CartDrawer />
      <FloatingActions />
      <StoreBottomNav />
    </div>
  </StorefrontLayoutContext.Provider>
);
