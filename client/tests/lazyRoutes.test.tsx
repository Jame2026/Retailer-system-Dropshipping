import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
vi.mock('../src/context/AuthContext.js', () => ({ AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('../src/context/NotificationContext.js', () => ({ NotificationProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('../src/context/CartContext.js', () => ({ CartProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('../src/context/SavedProductsContext.js', () => ({ SavedProductsProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('../src/components/auth/ProtectedRoute.js', () => ({ ProtectedRoute: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('../src/components/layout/StorefrontLayout.js', async () => { const { Outlet } = await import('react-router-dom'); return { StorefrontLayout: () => <div data-testid="storefront-layout"><Outlet /></div> }; });
vi.mock('../src/components/layout/AdminLayout.js', async () => { const { Outlet } = await import('react-router-dom'); return { AdminLayout: () => <div data-testid="admin-layout"><Outlet /></div> }; });
vi.mock('../src/pages/storefront/StorefrontHomePage.js', () => ({ StorefrontHomePage: () => <h1>Storefront home smoke page</h1> }));
vi.mock('../src/pages/storefront/StorefrontCatalogPage.js', () => ({ StorefrontCatalogPage: () => <h1>Shop catalog smoke page</h1> }));
vi.mock('../src/pages/storefront/StoreProductDetailPage.js', () => ({ StoreProductDetailPage: () => <h1>Product detail smoke page</h1> }));
vi.mock('../src/pages/storefront/NotFoundPage.js', () => ({ NotFoundPage: () => <h1>Storefront not found smoke page</h1> }));
vi.mock('../src/pages/AdminLoginPage.js', () => ({ AdminLoginPage: () => <h1>Admin login smoke page</h1> }));
vi.mock('../src/pages/DashboardPage.js', () => ({ DashboardPage: () => <h1>Admin dashboard smoke page</h1> }));
async function renderRoute(path: string) {
  window.history.replaceState({}, '', path);
  const { App } = await import('../src/App.js');
  return <App />;
}
describe('lazy route smoke tests', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_APP_MODE', 'all');
    window.history.replaceState({}, '', '/');
  });
  it('loads storefront home and lazy layout', async () => {
    render(await renderRoute('/'));
    expect(await screen.findByRole('heading', { name: 'Storefront home smoke page' })).toBeInTheDocument();
    expect(screen.getByTestId('storefront-layout')).toBeInTheDocument();
  });
  it('loads the lazy shop catalog', async () => {
    render(await renderRoute('/shop'));
    expect(await screen.findByRole('heading', { name: 'Shop catalog smoke page' })).toBeInTheDocument();
  });
  it('loads a parameterized product detail route', async () => {
    render(await renderRoute('/shop/smoke-product-123'));
    expect(await screen.findByRole('heading', { name: 'Product detail smoke page' })).toBeInTheDocument();
  });
  it('loads admin login without the protected shell', async () => {
    render(await renderRoute('/admin/login'));
    expect(await screen.findByRole('heading', { name: 'Admin login smoke page' })).toBeInTheDocument();
  });
  it('loads admin dashboard through the lazy admin layout', async () => {
    render(await renderRoute('/admin'));
    expect(await screen.findByRole('heading', { name: 'Admin dashboard smoke page' })).toBeInTheDocument();
    expect(screen.getByTestId('admin-layout')).toBeInTheDocument();
  });
});
