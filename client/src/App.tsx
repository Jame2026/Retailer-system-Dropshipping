import { Navigate, Route, Router } from '@solidjs/router';
import type { ParentComponent } from 'solid-js';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { CartProvider } from './context/CartContext';
import { SavedProductsProvider } from './context/SavedProductsContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AdminLayout } from './components/layout/AdminLayout';
import { StorefrontLayout } from './components/layout/StorefrontLayout';
import { StorefrontHomePage } from './pages/storefront/StorefrontHomePage';
import { StorefrontCatalogPage } from './pages/storefront/StorefrontCatalogPage';
import { UserPortalPage } from './pages/storefront/UserPortalPage';
import { LoginPage } from './pages/LoginPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { DashboardPage } from './pages/DashboardPage';
import { OrdersPage } from './pages/OrdersPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { CatalogPage } from './pages/CatalogPage';
import { PricingRulesPage } from './pages/PricingRulesPage';
import { SourcingPage } from './pages/SourcingPage';
import { CjProductsPage } from './pages/CjProductsPage';
import { ShippingPage } from './pages/ShippingPage';
import { SettingsPage } from './pages/SettingsPage';
const ProtectedAdminLayout: ParentComponent = () => <ProtectedRoute>
    <AdminLayout />
  </ProtectedRoute>;
export const App: ParentComponent = () => {
  return <AuthProvider>
      <NotificationProvider>
        <CartProvider>
          <SavedProductsProvider>
            <Router>
              <Route path="/" component={StorefrontLayout}>
                <Route path="/" component={StorefrontHomePage} />
                <Route path="/shop" component={StorefrontCatalogPage} />
                <Route path="/user" component={UserPortalPage} />
                <Route path="/client" component={UserPortalPage} />
              </Route>

              <Route path="/login" component={LoginPage} />
              <Route path="/admin/login" component={AdminLoginPage} />

              <Route path="/" component={ProtectedAdminLayout}>
                <Route path="/profile" component={ProfilePage} />
                <Route path="/admin" component={DashboardPage} />
                <Route path="/admin/orders" component={OrdersPage} />
                <Route path="/admin/orders/:id" component={OrderDetailPage} />
                <Route path="/admin/catalog" component={CatalogPage} />
                <Route path="/admin/pricing" component={PricingRulesPage} />
                <Route path="/admin/shipping" component={ShippingPage} />
                <Route path="/admin/sourcing" component={SourcingPage} />
                <Route path="/admin/products" component={CjProductsPage} />
                <Route path="/admin/cj-products" component={CjProductsPage} />
                <Route path="/admin/settings" component={SettingsPage} />
                <Route path="/orders" component={OrdersPage} />
                <Route path="/orders/:id" component={OrderDetailPage} />
                <Route path="/catalog" component={CatalogPage} />
                <Route path="/pricing" component={PricingRulesPage} />
                <Route path="/shipping" component={ShippingPage} />
                <Route path="/sourcing" component={SourcingPage} />
                <Route path="/products" component={CjProductsPage} />
                <Route path="/settings" component={SettingsPage} />
              </Route>

              <Route path="*" component={() => <Navigate href="/" />} />
            </Router>
          </SavedProductsProvider>
        </CartProvider>
      </NotificationProvider>
    </AuthProvider>;
};
export default App;
