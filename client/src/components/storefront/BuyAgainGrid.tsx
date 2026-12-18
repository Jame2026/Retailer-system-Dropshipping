import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw, Package, Check, ArrowRight } from 'lucide-react';
import { reorderService, PreviouslyOrderedProduct } from '../../services/reorderService.js';
import { isRequestCanceled } from '../../services/api.client.js';
import { useCart } from '../../context/CartContext.js';
import { useNotification } from '../../context/NotificationContext.js';
import { formatCurrency, formatCategoryLabel } from '../../utils/formatCurrency.js';
import { ErrorState } from '../common/ErrorState.js';

const FALLBACK_IMG = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80';

export const BuyAgainGrid: React.FC = () => {
  const { addToCart } = useCart();
  const { showToast } = useNotification();
  const [products, setProducts] = useState<PreviouslyOrderedProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [addedKey, setAddedKey] = useState<string | null>(null);

  const loadProducts = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    try {
      const items = await reorderService.getPreviouslyOrderedProducts(signal);
      setProducts(items);
    } catch (err: any) {
      if (!isRequestCanceled(err)) {
        setError(err.message || 'Could not load previously ordered products');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadProducts(controller.signal);
    return () => controller.abort();
  }, [loadProducts]);

  const handleReorderProduct = (product: PreviouslyOrderedProduct) => {
    const key = `${product.id}:${product.variantId || product.sku}`;
    addToCart(
      {
        id: product.id,
        sku: product.sku,
        variantId: product.variantId,
        variantName: product.variantName,
        title: product.title,
        price: product.price,
        originalPrice: product.originalPrice,
        image: product.image || FALLBACK_IMG,
        category: product.category,
      },
      1,
      true
    );
    setAddedKey(key);
    showToast('success', 'Added to Cart', `${product.title} is ready for checkout.`);
    setTimeout(() => setAddedKey((prev) => (prev === key ? null : prev)), 1500);
  };

  if (loading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-72 rounded-xl bg-slate-100 animate-pulse border border-slate-200" />
        ))}
      </div>
    );
  }

  if (error) {
    return <ErrorState variant="card" title="Could Not Load Past Items" message={error} onRetry={() => loadProducts()} />;
  }

  if (products.length === 0) {
    return (
      <div className="text-center py-14 bg-white rounded-xl border border-slate-200 p-8 space-y-3">
        <Package className="w-8 h-8 text-slate-600 mx-auto" />
        <h3 className="text-sm font-bold text-slate-900">No past items yet</h3>
        <Link
          to="/shop"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold transition-colors"
        >
          Browse Shop <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
      {products.map((item) => {
        const key = `${item.id}:${item.variantId || item.sku}`;
        const isAdded = addedKey === key;
        const productUrl = `/shop/${encodeURIComponent(item.id)}`;

        return (
          <div
            key={key}
            className="group bg-white rounded-xl border border-slate-200 hover:border-primary/60 hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden"
          >
            <Link to={productUrl} className="relative aspect-square w-full bg-slate-50/70 p-4 overflow-hidden block">
              <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 text-xs font-semibold rounded bg-white/95 text-slate-700 border border-slate-200">
                {item.timesOrdered}× ordered
              </span>
              <img
                src={item.image || FALLBACK_IMG}
                alt={item.title}
                onError={(e) => {
                  if (e.currentTarget.dataset.fb) return;
                  e.currentTarget.dataset.fb = '1';
                  e.currentTarget.src = FALLBACK_IMG;
                }}
                className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                loading="lazy"
              />
            </Link>

            <div className="p-4 flex flex-col justify-between flex-1 space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs uppercase tracking-wider text-primary-dark font-semibold truncate">
                    {formatCategoryLabel(item.category, 'General')}
                  </span>
                  <span className="text-xs text-slate-600 shrink-0">
                    {new Date(item.lastOrderedAt).toLocaleDateString()}
                  </span>
                </div>
                <Link
                  to={productUrl}
                  className="text-xs font-semibold text-slate-900 line-clamp-2 leading-relaxed hover:text-primary-dark transition-colors"
                  title={item.title}
                >
                  {item.title}
                </Link>
                {item.variantName && (
                  <p className="text-xs text-slate-500 mt-1 truncate">
                    {item.variantName}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="flex flex-col font-mono">
                  <span className="text-sm font-bold text-slate-900">
                    {formatCurrency(item.price)}
                  </span>
                  {item.originalPrice && item.originalPrice > item.price && (
                    <span className="text-xs text-slate-600 line-through">
                      {formatCurrency(item.originalPrice)}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleReorderProduct(item)}
                  disabled={isAdded}
                  className={`px-3 py-1.5 rounded-lg font-semibold text-xs flex items-center gap-1.5 transition-colors ${
                    isAdded
                      ? 'bg-primary text-on-primary'
                      : 'bg-primary-tint hover:bg-primary text-primary-dark hover:text-on-primary'
                  }`}
                >
                  {isAdded ? (
                    <>
                      <Check className="w-3.5 h-3.5 stroke-[3]" /> Added
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" /> Reorder
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
