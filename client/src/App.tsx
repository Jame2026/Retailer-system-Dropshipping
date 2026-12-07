import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.js';
import { NotificationProvider } from './context/NotificationContext.js';
import { CartProvider } from './context/CartContext.js';
import { SavedProductsProvider } from './context/SavedProductsContext.js';
import { ProtectedRoute } from './components/auth/ProtectedRoute.js';
import { env } from './config/env.js';

import { AdminLayout } from './components/layout/AdminLayout.js';
import { StorefrontLayout } from './components/layout/StorefrontLayout.js';
import { StorefrontHomePage } from './pages/storefront/StorefrontHomePage.js';
import { StorefrontCatalogPage } from './pages/storefront/StorefrontCatalogPage.js';
import { StoreProductDetailPage } from './pages/storefront/StoreProductDetailPage.js';
import { NotFoundPage } from './pages/storefront/NotFoundPage.js';
import { UserPortalPage } from './pages/storefront/UserPortalPage.js';
import { CustomerAuthPage } from './pages/storefront/CustomerAuthPage.js';

import { AdminLoginPage } from './pages/AdminLoginPage.js';
import { ProfilePage } from './pages/ProfilePage.js';
import { DashboardPage } from './pages/DashboardPage.js';
import { OrdersPage } from './pages/OrdersPage.js';
import { OrderDetailPage } from './pages/OrderDetailPage.js';
import { CatalogPage } from './pages/CatalogPage.js';
import { PricingRulesPage } from './pages/PricingRulesPage.js';
import { SourcingPage } from './pages/SourcingPage.js';
import { CjProductsPage } from './pages/CjProductsPage.js';
import { ShippingPage } from './pages/ShippingPage.js';
import { SettingsPage } from './pages/SettingsPage.js';

export const App: React.FC = () => {
  const mode = env.VITE_APP_MODE;
  const allowStore = mode === 'storefront' || mode === 'all';
  const allowAdmin = mode === 'admin' || mode === 'all';

  useEffect(() => {
    const isAdmin = mode === 'admin';
    document.title = isAdmin ? 'Dropship Core | Store Manager' : 'VOISEN | Direct Store';
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (icon) icon.href = isAdmin ? '/dropship-logo-emblem.png' : '/voisen-logo-emblem.jpg';
  }, [mode]);

  return (
    <AuthProvider>
      <NotificationProvider>
        <CartProvider>
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <SavedProductsProvider>
              <Routes>
                {allowStore && (
                  <>
                    <Route element={<StorefrontLayout />}>
                      <Route path="/" element={<StorefrontHomePage />} />
                      <Route path="/shop" element={<StorefrontCatalogPage />} />
                      <Route path="/shop/:id" element={<StoreProductDetailPage />} />
                      <Route path="/user" element={<UserPortalPage />} />
                      <Route path="/client" element={<Navigate to="/user" replace />} />
                      {mode === 'storefront' && <Route path="*" element={<NotFoundPage />} />}
                    </Route>
                    <Route path="/account/login" element={<CustomerAuthPage />} />
                  </>
                )}

                {allowAdmin && (
                  <>
                    {mode === 'admin' && <Route path="/" element={<Navigate to="/admin" replace />} />}
                    <Route path="/login" element={<Navigate to="/admin/login" replace />} />
                    <Route path="/admin/login" element={<AdminLoginPage />} />
                    <Route element={<ProtectedRoute><AdminLayout /></ProtectedRoute>}>
                      <Route path="/profile" element={<Navigate to="/admin/profile" replace />} />
                      <Route path="/admin/profile" element={<ProfilePage />} />
                      <Route path="/admin" element={<DashboardPage />} />
                      <Route path="/admin/orders" element={<OrdersPage />} />
                      <Route path="/admin/orders/:id" element={<OrderDetailPage />} />
                      <Route path="/admin/catalog" element={<CatalogPage />} />
                      <Route path="/admin/pricing" element={<PricingRulesPage />} />
                      <Route path="/admin/shipping" element={<ShippingPage />} />
                      <Route path="/admin/sourcing" element={<SourcingPage />} />
                      <Route path="/admin/products" element={<CjProductsPage />} />
                      <Route path="/admin/cj-products" element={<Navigate to="/admin/products" replace />} />
                      <Route path="/admin/settings" element={<SettingsPage />} />
                    </Route>
                  </>
                )}

                {mode === 'admin' ? (
                  <Route path="*" element={<Navigate to="/admin" replace />} />
                ) : mode === 'all' ? (
                  <Route element={<StorefrontLayout />}>
                    <Route path="*" element={<NotFoundPage />} />
                  </Route>
                ) : null}
              </Routes>
            </SavedProductsProvider>
          </BrowserRouter>
        </CartProvider>
      </NotificationProvider>
    </AuthProvider>
  );
};

export default App;
