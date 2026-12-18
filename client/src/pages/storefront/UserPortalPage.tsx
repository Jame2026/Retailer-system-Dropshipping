import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useSearchParams, NavLink } from 'react-router-dom';
import { useSavedProducts } from '../../context/SavedProductsContext.js';
import { useCart } from '../../context/CartContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotification } from '../../context/NotificationContext.js';
import { catalogService } from '../../services/catalogService.js';
import { UserPortalHeader } from '../../components/storefront/UserPortalHeader.js';
import { SavedProductCard } from '../../components/storefront/SavedProductCard.js';
import { CustomerOrdersList } from '../../components/storefront/CustomerOrdersList.js';
import { CustomerProfileCard } from '../../components/storefront/CustomerProfileCard.js';
import { BuyAgainGrid } from '../../components/storefront/BuyAgainGrid.js';
import { ProductCard, ProductItem } from '../../components/storefront/ProductCard.js';
import { ProductGridSkeleton } from '../../components/common/ProductGridSkeleton.js';
import { ErrorState } from '../../components/common/ErrorState.js';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.js';
import { Heart, Search, ShoppingBag, Sparkles, Package, User, RefreshCw, RotateCcw } from 'lucide-react';

type PortalTab = 'saved' | 'orders' | 'buy-again' | 'explore' | 'profile';

export const UserPortalPage: React.FC = () => {
  const { savedProducts, clearSavedProducts, totalSaved, loadingSaved, savedProductsError, retrySavedProducts } = useSavedProducts();
  const { addToCart, totalItems: totalCartItems } = useCart();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useNotification();
  const [searchParams, setSearchParams] = useSearchParams();

  const paramTab = searchParams.get('tab');
  const initialTab: PortalTab =
    paramTab === 'orders' || paramTab === 'buy-again' || paramTab === 'explore' || paramTab === 'profile' ? paramTab : 'saved';
  const [activeTab, setActiveTab] = useState<PortalTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [exploreProducts, setExploreProducts] = useState<ProductItem[]>([]);
  const [loadingExplore, setLoadingExplore] = useState(false);
  const [exploreError, setExploreError] = useState('');

  useEffect(() => {
    if (paramTab === 'orders' || paramTab === 'buy-again' || paramTab === 'explore' || paramTab === 'saved' || paramTab === 'profile') {
      setActiveTab(paramTab);
    }
  }, [paramTab]);

  const loadExplore = useCallback((forceRefresh = false) => {
    setLoadingExplore(true);
    setExploreError('');
    catalogService
      .getStorefrontProducts({ limit: 8, sortBy: 'newest' }, forceRefresh)
      .then((res) => setExploreProducts(res.items || []))
      .catch((err: any) => setExploreError(err?.message || 'Unable to load fresh arrivals.'))
      .finally(() => setLoadingExplore(false));
  }, []);

  useEffect(() => {
    if (activeTab === 'explore') loadExplore(false);
  }, [activeTab, loadExplore]);

  const switchTab = (tab: PortalTab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'saved' ? {} : { tab });
  };

  const filteredSaved = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return savedProducts;
    return savedProducts.filter(
      (p) => p.title.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.category?.toLowerCase().includes(q)
    );
  }, [savedProducts, searchQuery]);

  const handleMoveAllToCart = () => {
    if (savedProducts.length === 0) return;
    savedProducts.forEach((p, idx) => addToCart(p, 1, idx === savedProducts.length - 1));
    showToast('success', 'Moved to Cart', `Added all ${savedProducts.length} saved products to your cart.`);
  };

  return (
    <div className="max-w-[1920px] w-full mx-auto px-4 sm:px-6 lg:px-10 2xl:px-14 py-8 space-y-6 text-slate-900 animate-page-in">
      <UserPortalHeader
        totalSaved={totalSaved} totalCartItems={totalCartItems} userName={user?.name}
        onMoveAllToCart={handleMoveAllToCart} onClearAllSaved={() => setConfirmClearOpen(true)}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'saved' as PortalTab, label: `Saved (${totalSaved})`, icon: Heart },
            { id: 'orders' as PortalTab, label: 'Orders', icon: Package },
            { id: 'buy-again' as PortalTab, label: 'Buy Again', icon: RotateCcw },
            { id: 'profile' as PortalTab, label: 'Profile', icon: User },
            { id: 'explore' as PortalTab, label: 'Explore', icon: Sparkles },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => switchTab(id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === id ? 'bg-primary text-on-primary' : 'bg-white border border-slate-200 text-slate-700 hover:border-primary hover:text-primary-dark'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {activeTab === 'saved' && totalSaved > 0 && (
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text" placeholder="Filter saved..." value={searchQuery}
              aria-label="Filter saved items"
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-primary-dark focus:ring-2 focus:ring-primary/30"
            />
          </div>
        )}
      </div>

      <div key={activeTab} className="animate-backdrop-in">
        {activeTab === 'orders' ? (
          <CustomerOrdersList />
        ) : activeTab === 'buy-again' ? (
          !isAuthenticated ? (
            <div className="py-14 text-center rounded-xl border border-slate-200 bg-white p-8 space-y-3">
              <RotateCcw className="w-8 h-8 text-primary-dark mx-auto" />
              <h3 className="text-sm font-bold text-slate-900">Sign in to reorder past items</h3>
              <NavLink to="/account/login" state={{ from: '/user?tab=buy-again' }} className="inline-flex items-center px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary font-semibold text-xs">
                Sign In
              </NavLink>
            </div>
          ) : (
            <BuyAgainGrid />
          )
        ) : activeTab === 'profile' ? (
          <CustomerProfileCard />
        ) : activeTab === 'saved' ? (
          !isAuthenticated ? (
            <div className="py-14 text-center rounded-xl border border-slate-200 bg-white p-8 space-y-3">
              <Heart className="w-8 h-8 text-primary-dark mx-auto" />
              <h3 className="text-sm font-bold text-slate-900">Sign in to view saved items</h3>
              <NavLink to="/account/login" state={{ from: '/user' }} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary font-semibold text-xs">
                Sign In
              </NavLink>
            </div>
          ) : (
            <div className="space-y-4">
              {savedProductsError && <ErrorState variant="banner" title="Saved Items Sync Issue" message={savedProductsError} onRetry={retrySavedProducts} isRetrying={loadingSaved} />}
              {loadingSaved && savedProducts.length === 0 ? (
                <ProductGridSkeleton count={4} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5" />
              ) : savedProductsError && savedProducts.length === 0 ? null : filteredSaved.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
                  {filteredSaved.map((product) => <SavedProductCard key={product.id || product.sku} product={product} />)}
                </div>
              ) : (
                <div className="py-16 text-center rounded-xl border border-slate-200 bg-white p-8 space-y-3">
                  <Heart className="w-8 h-8 text-slate-600 mx-auto" />
                  <h3 className="text-sm font-bold text-slate-900">{searchQuery ? 'No matching items' : 'No saved items yet'}</h3>
                  <NavLink to="/shop" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary font-semibold text-xs">
                    <ShoppingBag className="w-3.5 h-3.5" /> Browse Shop
                  </NavLink>
                </div>
              )}
            </div>
          )
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Fresh Arrivals</h3>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => loadExplore(true)} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-primary-dark">
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingExplore ? 'animate-spin' : ''}`} /> Refresh
                </button>
                <NavLink to="/shop" className="text-xs font-semibold text-primary-dark hover:underline">View All →</NavLink>
              </div>
            </div>
            {exploreError && <ErrorState variant="banner" title="Catalog Issue" message={exploreError} onRetry={() => loadExplore(true)} isRetrying={loadingExplore} />}
            {loadingExplore && exploreProducts.length === 0 ? (
              <ProductGridSkeleton count={8} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5" />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
                {exploreProducts.map((product) => <ProductCard key={product.id} product={product} />)}
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmClearOpen} title="Clear Saved Products"
        message="Remove all saved items from your wishlist?" confirmLabel="Clear All" destructive
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          clearSavedProducts();
          setConfirmClearOpen(false);
          showToast('info', 'List Cleared', 'Your saved products list has been cleared.');
        }}
      />
    </div>
  );
};

export default UserPortalPage;
