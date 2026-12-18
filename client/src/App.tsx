import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { StorefrontThemeSync } from './theme/storefrontTheme.js';
import { AuthProvider } from './context/AuthContext.js';
import { NotificationProvider } from './context/NotificationContext.js';
import { CartProvider } from './context/CartContext.js';
import { SavedProductsProvider } from './context/SavedProductsContext.js';
import { ProtectedRoute } from './components/auth/ProtectedRoute.js';
import { env } from './config/env.js';
import { STORE_POLICY } from './config/storePolicy.js';
import { BRAND_NAME } from './config/brandSeasons.js';
import { SeasonFavicon } from './components/common/brand/SeasonFavicon.js';

// Eager: the shopping funnel itself. These are what a first visit paints, so putting
// them behind a dynamic import would add a round trip to the page we most want fast.
const StorefrontLayout = lazy(() => import('./components/layout/StorefrontLayout.js').then((m) => ({ default: m.StorefrontLayout })));
const StorefrontHomePage = lazy(() => import('./pages/storefront/StorefrontHomePage.js').then((m) => ({ default: m.StorefrontHomePage })));
const StorefrontCatalogPage = lazy(() => import('./pages/storefront/StorefrontCatalogPage.js').then((m) => ({ default: m.StorefrontCatalogPage })));
const StoreProductDetailPage = lazy(() => import('./pages/storefront/StoreProductDetailPage.js').then((m) => ({ default: m.StoreProductDetailPage })));
import { NotFoundPage } from './pages/storefront/NotFoundPage.js';

// Lazy: everything a shopper does not need in order to browse and buy. The admin
// surface alone is eleven pages; shipping it to every customer was most of the bundle.
const UserPortalPage = lazy(() => import('./pages/storefront/UserPortalPage.js').then((m) => ({ default: m.UserPortalPage })));
const CustomerAuthPage = lazy(() => import('./pages/storefront/CustomerAuthPage.js').then((m) => ({ default: m.CustomerAuthPage })));
const ShippingPolicyPage = lazy(() => import('./pages/storefront/ShippingPolicyPage.js').then((m) => ({ default: m.ShippingPolicyPage })));
const RefundPolicyPage = lazy(() => import('./pages/storefront/RefundPolicyPage.js').then((m) => ({ default: m.RefundPolicyPage })));
const TermsPage = lazy(() => import('./pages/storefront/TermsPage.js').then((m) => ({ default: m.TermsPage })));
const PrivacyPage = lazy(() => import('./pages/storefront/PrivacyPage.js').then((m) => ({ default: m.PrivacyPage })));
const AboutPage = lazy(() => import('./pages/storefront/AboutPage.js').then((m) => ({ default: m.AboutPage })));
const BlogListPage = lazy(() => import('./pages/storefront/BlogListPage.js').then((m) => ({ default: m.BlogListPage })));
const BlogPostPage = lazy(() => import('./pages/storefront/BlogPostPage.js').then((m) => ({ default: m.BlogPostPage })));
const ContactPage = lazy(() => import('./pages/storefront/ContactPage.js').then((m) => ({ default: m.ContactPage })));
const PaymentMethodsPage = lazy(() => import('./pages/storefront/PaymentMethodsPage.js').then((m) => ({ default: m.PaymentMethodsPage })));
const PaymentReturnPage = lazy(() => import('./pages/storefront/PaymentReturnPage.js').then((m) => ({ default: m.PaymentReturnPage })));

const CheckoutResultPage = lazy(() => import('./pages/storefront/CheckoutResultPage.js').then((m) => ({ default: m.CheckoutResultPage })));
const DemoPaymentPage = lazy(() => import('./pages/storefront/DemoPaymentPage.js').then((m) => ({ default: m.DemoPaymentPage })));
const AdminLayout = lazy(() => import('./components/layout/AdminLayout.js').then((m) => ({ default: m.AdminLayout })));
const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage.js').then((m) => ({ default: m.AdminLoginPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage.js').then((m) => ({ default: m.ProfilePage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage.js').then((m) => ({ default: m.DashboardPage })));
const OrdersPage = lazy(() => import('./pages/OrdersPage.js').then((m) => ({ default: m.OrdersPage })));
const OrderDetailPage = lazy(() => import('./pages/OrderDetailPage.js').then((m) => ({ default: m.OrderDetailPage })));
const CatalogPage = lazy(() => import('./pages/CatalogPage.js').then((m) => ({ default: m.CatalogPage })));
const PricingRulesPage = lazy(() => import('./pages/PricingRulesPage.js').then((m) => ({ default: m.PricingRulesPage })));
const SourcingPage = lazy(() => import('./pages/SourcingPage.js').then((m) => ({ default: m.SourcingPage })));
const CjProductsPage = lazy(() => import('./pages/CjProductsPage.js').then((m) => ({ default: m.CjProductsPage })));
const ShippingPage = lazy(() => import('./pages/ShippingPage.js').then((m) => ({ default: m.ShippingPage })));
const BlogPostsPage = lazy(() => import('./pages/BlogPostsPage.js').then((m) => ({ default: m.BlogPostsPage })));
const NewsletterPage = lazy(() => import('./pages/NewsletterPage.js').then((m) => ({ default: m.NewsletterPage })));
const BlogEditorPage = lazy(() => import('./pages/BlogEditorPage.js').then((m) => ({ default: m.BlogEditorPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage.js').then((m) => ({ default: m.SettingsPage })));
const PaymentsPage = lazy(() => import('./pages/PaymentsPage.js').then((m) => ({ default: m.PaymentsPage })));
const PaymentDetailPage = lazy(() => import('./pages/PaymentDetailPage.js').then((m) => ({ default: m.PaymentDetailPage })));
const PaymentSettingsPage = lazy(() => import('./pages/PaymentSettingsPage.js').then((m) => ({ default: m.PaymentSettingsPage })));

/**
 * Shown while a lazy route's chunk arrives. It reserves the viewport height rather
 * than collapsing, so swapping it for the real page does not shift the layout.
 */
const RouteFallback: React.FC = () => (
  <div className="min-h-screen flex items-center justify-center bg-white" role="status" aria-live="polite">
    <span className="sr-only">Loading</span>
    <span className="w-6 h-6 rounded-full border-2 border-slate-200 border-t-primary animate-spin" aria-hidden="true" />
  </div>
);

export const App: React.FC = () => {
  const mode = env.VITE_APP_MODE;
  const allowStore = mode === 'storefront' || mode === 'all';
  const allowAdmin = mode === 'admin' || mode === 'all';

  useEffect(() => {
    const isAdmin = mode === 'admin';
    document.title = isAdmin ? `${BRAND_NAME} | Store Manager` : BRAND_NAME;
  }, [mode]);

  return (
    <AuthProvider>
      <NotificationProvider>
        <CartProvider>
          {/* The v6 `future` flags are the default behaviour in react-router v7, so they are gone. */}
          <BrowserRouter>
            <StorefrontThemeSync />
            <SeasonFavicon />
            <SavedProductsProvider>
              <Suspense fallback={<RouteFallback />}>
              <Routes>
                {allowStore && (
                  <>
                    <Route element={<StorefrontLayout />}>
                      <Route path="/" element={<StorefrontHomePage />} />
                      <Route path="/shop" element={<StorefrontCatalogPage />} />
                      <Route path="/shop/:id" element={<StoreProductDetailPage />} />
                      <Route path="/checkout/demo" element={import.meta.env.DEV ? <DemoPaymentPage /> : <Navigate to="/policies/payment-methods" replace />} />
                      <Route path="/checkout/success" element={STORE_POLICY.paymentProcessor ? <CheckoutResultPage success /> : <Navigate to="/policies/payment-methods" replace />} />
                      <Route path="/checkout/cancel" element={STORE_POLICY.paymentProcessor ? <CheckoutResultPage success={false} /> : <Navigate to="/policies/payment-methods" replace />} />
                      <Route path="/user" element={<UserPortalPage />} />
                      <Route path="/client" element={<Navigate to="/user" replace />} />

                      {/* Store policies (DS-31). */}
                      <Route path="/policies/shipping" element={<ShippingPolicyPage />} />
                      <Route path="/policies/refunds" element={<RefundPolicyPage />} />
                      <Route path="/policies/terms" element={<TermsPage />} />
                      <Route path="/policies/privacy" element={<PrivacyPage />} />
                      <Route path="/policies/payment-methods" element={<PaymentMethodsPage />} />
                      <Route path="/contact" element={<ContactPage />} />
                      <Route path="/about" element={<AboutPage />} />
                      <Route path="/blog" element={<BlogListPage />} />
                      <Route path="/blog/:slug" element={<BlogPostPage />} />
                      {/* Stripe 3-D Secure / redirect return route (DS-16, DS-37). */}
                      <Route path="/checkout/return" element={<PaymentReturnPage />} />
                      {/* Common alternative URLs, so an external link never 404s. */}
                      <Route path="/policies" element={<Navigate to="/policies/shipping" replace />} />
                      <Route path="/shipping" element={<Navigate to="/policies/shipping" replace />} />
                      <Route path="/returns" element={<Navigate to="/policies/refunds" replace />} />
                      <Route path="/refunds" element={<Navigate to="/policies/refunds" replace />} />
                      <Route path="/terms" element={<Navigate to="/policies/terms" replace />} />
                      <Route path="/privacy" element={<Navigate to="/policies/privacy" replace />} />
                      <Route path="/about-us" element={<Navigate to="/about" replace />} />
                      <Route path="/journal" element={<Navigate to="/blog" replace />} />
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
                      {/* Blog (DS-54). /new is declared before /:id so it is not read as a post id. */}
                      <Route path="/admin/blog" element={<BlogPostsPage />} />
                      <Route path="/admin/newsletter" element={<NewsletterPage />} />
                      <Route path="/admin/blog/new" element={<BlogEditorPage />} />
                      <Route path="/admin/blog/:id" element={<BlogEditorPage />} />
                      <Route path="/admin/settings" element={<SettingsPage />} />
                      {/* Payments (DS-37). /settings is declared before /:id so it is not read as an order id. */}
                      <Route path="/admin/payments" element={<PaymentsPage />} />
                      <Route path="/admin/payments/settings" element={<PaymentSettingsPage />} />
                      <Route path="/admin/payments/:id" element={<PaymentDetailPage />} />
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
              </Suspense>
            </SavedProductsProvider>
          </BrowserRouter>
        </CartProvider>
      </NotificationProvider>
    </AuthProvider>
  );
};

export default App;
