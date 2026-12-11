import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ProductItem } from '../components/storefront/ProductCard.js';
import { useAuth } from './AuthContext.js';
import { useNotification } from './NotificationContext.js';
import { savedProductService } from '../services/savedProductService.js';

interface SavedProductsContextValue {
  savedProducts: ProductItem[];
  isProductSaved: (idOrSku: string) => boolean;
  toggleSaveProduct: (product: ProductItem) => boolean;
  saveProduct: (product: ProductItem) => void;
  removeSavedProduct: (idOrSku: string) => void;
  clearSavedProducts: () => void;
  totalSaved: number;
  loadingSaved: boolean;
  savedProductsError: string;
  retrySavedProducts: () => void;
}

const PENDING_SAVE_KEY = 'voisen_pending_save';
const SavedProductsContext = createContext<SavedProductsContextValue | undefined>(undefined);

function readPendingSave(): ProductItem | null {
  try {
    const raw = localStorage.getItem(PENDING_SAVE_KEY);
    return raw ? (JSON.parse(raw) as ProductItem) : null;
  } catch {
    return null;
  }
}

export const SavedProductsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();
  const location = useLocation();
  const [savedProducts, setSavedProducts] = useState<ProductItem[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [savedProductsError, setSavedProductsError] = useState("");
  const [savedReloadKey, setSavedReloadKey] = useState(0);
  const savedOwnerRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      setSavedProducts([]);
      savedOwnerRef.current = null;
      setLoadingSaved(false);
      setSavedProductsError("");
      return;
    }
    if (savedOwnerRef.current !== user.id) {
      setSavedProducts([]);
      savedOwnerRef.current = user.id;
    }

    let cancelled = false;
    const syncAndLoad = async () => {
      setLoadingSaved(true);
      setSavedProductsError("");
      try {
        const pending = readPendingSave();
        let items: ProductItem[];
        if (pending) {
          items = await savedProductService.sync([pending]);
          try { localStorage.removeItem(PENDING_SAVE_KEY); } catch { /* The server save already succeeded. */ }
          if (!cancelled) {
            showToast('success', 'Product Saved', `Saved "${pending.title}" to your account.`);
          }
        } else {
          items = await savedProductService.list();
        }
        if (!cancelled) setSavedProducts(items);
      } catch (err) {
        if (!cancelled) setSavedProductsError(err instanceof Error ? err.message : "Could not load your saved items.");
        console.error('Failed to load saved products for user:', err);
      } finally {
        if (!cancelled) setLoadingSaved(false);
      }
    };

    syncAndLoad();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user?.id, savedReloadKey]);

  const requireLoginToSave = (product: ProductItem) => {
    try {
      localStorage.setItem(PENDING_SAVE_KEY, JSON.stringify(product));
    } catch {
      // Ignore storage errors
    }
    showToast('info', 'Sign in required', 'Sign in to save this product to your account.');
    const from = `${location.pathname}${location.search}`;
    navigate('/account/login', { state: { from } });
  };

  const isProductSaved = (idOrSku: string): boolean => {
    return isAuthenticated && savedProducts.some((p) => p.id === idOrSku || p.sku === idOrSku);
  };

  const saveProduct = (product: ProductItem) => {
    if (!isAuthenticated) {
      requireLoginToSave(product);
      return;
    }
    setSavedProducts((prev) => {
      if (prev.some((p) => p.id === product.id || p.sku === product.sku)) return prev;
      return [product, ...prev];
    });
    savedProductService.save(product).catch((err) => console.error('Failed to save product:', err));
  };

  const removeSavedProduct = (idOrSku: string) => {
    if (!isAuthenticated) return;
    setSavedProducts((prev) => prev.filter((p) => p.id !== idOrSku && p.sku !== idOrSku));
    savedProductService.remove(idOrSku).catch((err) => console.error('Failed to remove saved product:', err));
  };

  const toggleSaveProduct = (product: ProductItem): boolean => {
    if (!isAuthenticated) {
      requireLoginToSave(product);
      return false;
    }
    const exists = isProductSaved(product.id) || isProductSaved(product.sku);
    if (exists) {
      removeSavedProduct(product.id || product.sku);
      return false;
    }
    saveProduct(product);
    return true;
  };

  const clearSavedProducts = () => {
    if (!isAuthenticated) return;
    setSavedProducts([]);
    savedProductService.clear().catch((err) => console.error('Failed to clear saved products:', err));
  };

  return (
    <SavedProductsContext.Provider
      value={{
        savedProducts,
        isProductSaved,
        toggleSaveProduct,
        saveProduct,
        removeSavedProduct,
        clearSavedProducts,
        totalSaved: savedProducts.length,
        loadingSaved,
        savedProductsError,
        retrySavedProducts: () => setSavedReloadKey((current) => current + 1),
      }}
    >
      {children}
    </SavedProductsContext.Provider>
  );
};

export function useSavedProducts() {
  const context = useContext(SavedProductsContext);
  if (!context) throw new Error('useSavedProducts must be used within SavedProductsProvider');
  return context;
}
