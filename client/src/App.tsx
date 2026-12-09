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
import { ShippingPolicyPage } from './pages/storefront/ShippingPolicyPage.js';
import { RefundPolicyPage } from './pages/storefront/RefundPolicyPage.js';
import { TermsPage } from './pages/storefront/TermsPage.js';
import { PrivacyPage } from './pages/storefront/PrivacyPage.js';
import { ContactPage } from './pages/storefront/ContactPage.js';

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
    if (icon) icon.href = isAdmin ? '/dropship-logo-emblem.png' : '/voisen-logo-emblem.png';
  }, [mode]);

  return (
    <AuthProvider>
      <NotificationProvider>
        <CartProvider>
          {/* The v6 `future` flags are the default behaviour in react-router v7, so they are gone. */}
          <BrowserRouter>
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

                      {/* Store policies (DS-31). Stripe reviews these during account activation. */}
                      <Route path="/policies/shipping" element={<ShippingPolicyPage />} />
                      <Route path="/policies/refunds" element={<RefundPolicyPage />} />
                      <Route path="/policies/terms" element={<TermsPage />} />
                      <Route path="/policies/privacy" element={<PrivacyPage />} />
                      <Route path="/contact" element={<ContactPage />} />
                      {/* Common alternative URLs, so an external link never 404s. */}
                      <Route path="/policies" element={<Navigate to="/policies/shipping" replace />} />
                      <Route path="/shipping" element={<Navigate to="/policies/shipping" replace />} />
                      <Route path="/returns" element={<Navigate to="/policies/refunds" replace />} />
                      <Route path="/refunds" element={<Navigate to="/policies/refunds" replace />} />
                      <Route path="/terms" element={<Navigate to="/policies/terms" replace />} />
                      <Route path="/privacy" element={<Navigate to="/policies/privacy" replace />} />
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
