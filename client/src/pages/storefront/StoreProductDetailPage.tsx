import React, { useState } from 'react';
import { NavLink, useParams } from 'react-router-dom';
import { ArrowLeft, Heart, Share2, ShieldCheck, Star, Truck } from 'lucide-react';
import { useCart } from '../../context/CartContext.js';
import { useSavedProducts } from '../../context/SavedProductsContext.js';
import { useNotification } from '../../context/NotificationContext.js';
import { formatCurrency, formatCategoryLabel } from '../../utils/formatCurrency.js';
import { FREE_SHIPPING_THRESHOLD } from '../../utils/storeOrders.js';
import { useProductDetail } from '../../hooks/useProductDetail.js';
import { ProductCard } from '../../components/storefront/ProductCard.js';
import { ProductPurchaseOptions } from '../../components/storefront/ProductPurchaseOptions.js';
import { StoreProductGallery } from '../../components/storefront/StoreProductGallery.js';
import { StickyBuyBar } from '../../components/storefront/StickyBuyBar.js';
import { StoreProductInfoPanels } from '../../components/storefront/StoreProductInfoPanels.js';
import { ErrorState } from '../../components/common/ErrorState.js';

export const StoreProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { addToCart } = useCart();
  const { isProductSaved, toggleSaveProduct } = useSavedProducts();
  const { showToast } = useNotification();
  const [added, setAdded] = useState(false);

  const {
    product, related, loading, error, selectedVariant, setSelectedVariant,
    activeImage, setActiveImage, quantity, setQuantity, loadProduct,
  } = useProductDetail(id);

  if (loading) {
    return (
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        <div className="bg-white rounded-xl border border-slate-200 p-6 grid grid-cols-1 lg:grid-cols-2 gap-8 animate-pulse">
          <div className="aspect-square rounded-xl bg-slate-100" />
          <div className="space-y-4 py-2">
            <div className="h-4 w-32 bg-slate-100 rounded" />
            <div className="h-8 w-3/4 bg-slate-100 rounded" />
            <div className="h-10 w-40 bg-slate-100 rounded" />
            <div className="h-24 w-full bg-slate-100 rounded" />
            <div className="h-12 w-full bg-slate-100 rounded-xl" />
          </div>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-12">
        <ErrorState variant="card" title="Failed to Load Product" message={error} onRetry={() => loadProduct(true)} />
      </main>
    );
  }

  if (!product) {
    return (
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Product not found</h1>
        <p className="text-sm text-muted">This item may have moved or is temporarily unavailable.</p>
        <NavLink to="/shop" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold">
          <ArrowLeft className="w-4 h-4" /> Back to Shop
        </NavLink>
      </main>
    );
  }

  const isSaved = isProductSaved(product.id || product.sku);
  const activePrice = selectedVariant?.price ?? product.price;
  const activeSku = selectedVariant?.sku || product.sku;
  const discountPct = product.originalPrice && product.originalPrice > activePrice
    ? Math.round(((product.originalPrice - activePrice) / product.originalPrice) * 100)
    : 0;
  const gallery = Array.from(new Set([product.image, ...(product.images || []), activeImage].filter(Boolean)));

  const handleAdd = (openDrawer: boolean) => {
    addToCart(
      {
        id: product.id, sku: activeSku, variantId: selectedVariant?.vid, variantName: selectedVariant?.name,
        title: product.title, price: activePrice, originalPrice: product.originalPrice,
        image: selectedVariant?.image || activeImage || product.image, category: product.category,
      },
      quantity, openDrawer
    );
    if (!openDrawer) {
      setAdded(true);
      setTimeout(() => setAdded(false), 1500);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('success', 'Link Copied', 'Product URL copied to clipboard.');
    } catch {
      showToast('info', 'Share Link', window.location.href);
    }
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-10 animate-page-in">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 min-w-0">
          <NavLink to="/" className="hover:text-primary-dark shrink-0">Home</NavLink>
          <span>/</span>
          <NavLink to="/shop" className="hover:text-primary-dark shrink-0">Shop</NavLink>
          {product.category && (
            <>
              <span>/</span>
              <NavLink to={`/shop?category=${encodeURIComponent(product.category)}`} className="hover:text-primary-dark truncate max-w-[140px]">
                {formatCategoryLabel(product.category, 'Store')}
              </NavLink>
            </>
          )}
          <span>/</span>
          <span className="font-semibold text-slate-900 truncate max-w-[200px] sm:max-w-md">{product.title}</span>
        </nav>
        <button type="button" onClick={handleShare} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-slate-200 hover:border-primary hover:text-primary-dark font-medium text-slate-700 transition-colors shrink-0">
          <Share2 className="w-3.5 h-3.5" /> Share
        </button>
      </div>

      <div className="bg-white rounded-panel border border-base-300 overflow-hidden grid grid-cols-1 lg:grid-cols-2 shadow-card">
        <StoreProductGallery title={product.title} activeImage={activeImage || product.image} images={gallery} onSelect={setActiveImage} />

        <div id="product-buy-box" className="p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3.5">
            <div className="flex items-center justify-between text-xs">
              <NavLink to={`/shop?category=${encodeURIComponent(product.category)}`} className="font-semibold uppercase tracking-widest text-primary-dark hover:underline">
                {formatCategoryLabel(product.category, 'Store')}
              </NavLink>
              <span className="font-mono text-slate-600">SKU: {activeSku}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-snug">{product.title}</h1>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-baseline gap-2.5 font-mono">
                <span className="text-4xl font-extrabold text-primary-dark">{formatCurrency(activePrice)}</span>
                {product.originalPrice && product.originalPrice > activePrice && (
                  <span className="text-sm text-slate-600 line-through">{formatCurrency(product.originalPrice)}</span>
                )}
              </div>
              {discountPct > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-sale text-white text-xs font-extrabold">
                  Save {discountPct}%
                </span>
              )}
              {product.rating ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-md">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {product.rating.toFixed(1)}
                </span>
              ) : null}
            </div>

            <StoreProductInfoPanels description={product.description} />
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-100">
            <ProductPurchaseOptions
              variants={product.variants}
              selectedVariant={selectedVariant}
              onSelectVariant={(v) => {
                setSelectedVariant(v);
                if (v.image) setActiveImage(v.image);
                if (v.inventory !== undefined && v.inventory > 0 && quantity > v.inventory) setQuantity(v.inventory);
              }}
              quantity={quantity}
              onChangeQuantity={setQuantity}
              unitPrice={activePrice}
              added={added}
              onAddToCart={handleAdd}
            />
            <button type="button" onClick={() => toggleSaveProduct(product)} className="w-full py-3 rounded-full bg-white hover:bg-primary-tint border border-slate-200 hover:border-primary/30 text-slate-700 hover:text-primary-dark text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors">
              <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-primary text-primary-dark' : ''}`} />
              <span>{isSaved ? 'Saved in Wishlist' : 'Save to Wishlist'}</span>
            </button>
            <div className="flex items-center justify-between text-xs text-muted pt-1">
              <span className="flex items-center gap-1"><Truck className="w-3.5 h-3.5 text-primary-dark" /> Free shipping ${FREE_SHIPPING_THRESHOLD}+</span>
              <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-primary-dark" /> 6-hour order protection</span>
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">You Might Also Like</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
            {related.map((item) => <ProductCard key={item.id} product={item} />)}
          </div>
        </section>
      )}
          <StickyBuyBar title={product.title} image={selectedVariant?.image || activeImage || product.image} price={activePrice} added={added} onAdd={() => handleAdd(false)} onBuy={() => handleAdd(true)} />
    </main>
  );
};
