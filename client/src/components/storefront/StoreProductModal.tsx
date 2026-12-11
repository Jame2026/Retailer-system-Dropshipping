import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Heart, ShieldCheck, Truck, ExternalLink, Star, AlertCircle } from 'lucide-react';
import { catalogService } from '../../services/catalogService.js';
import { useCart } from '../../context/CartContext.js';
import { useSavedProducts } from '../../context/SavedProductsContext.js';
import { formatCurrency, formatCategoryLabel } from '../../utils/formatCurrency.js';
import { isVariantOutOfStock } from '../../utils/productAvailability.js';
import { FREE_SHIPPING_THRESHOLD } from '../../utils/storeOrders.js';
import { ProductItem, ProductVariantOption } from './ProductCard.js';
import { ProductPurchaseOptions } from './ProductPurchaseOptions.js';
import { StoreProductGallery } from './StoreProductGallery.js';

export interface StoreProductModalProps {
  product: ProductItem;
  isOpen: boolean;
  onClose: () => void;
}

export const StoreProductModal: React.FC<StoreProductModalProps> = ({ product, isOpen, onClose }) => {
  const { addToCart } = useCart();
  const { isProductSaved, toggleSaveProduct } = useSavedProducts();
  const [detail, setDetail] = useState<ProductItem>(product);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariantOption | null>(null);
  const [activeImage, setActiveImage] = useState(product.image);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    setDetail(product);
    setActiveImage(product.image);
    setSelectedVariant(null);
    setQuantity(1);
    setLoading(true);
    setLoadError(null);
    catalogService
      .getStorefrontProductById(product.id, true)
      .then((res) => {
        if (!mounted || !res) return;
        setDetail(res);
        setActiveImage(res.image || product.image);
        if (res.variants?.length) {
          const firstAvailable = res.variants.find((v) => (v.inventory ?? 1) > 0) || res.variants[0];
          setSelectedVariant(firstAvailable);
          if (firstAvailable.image) setActiveImage(firstAvailable.image);
        }
      })
      .catch(() => {
        if (mounted) setLoadError('Some product options could not be refreshed. Open full details to try again.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, [isOpen, product]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isSaved = isProductSaved(detail.id || detail.sku);
  const activePrice = selectedVariant?.price ?? detail.price ?? product.price;
  const activeSku = selectedVariant?.sku || detail.sku || product.sku;
  const discountPct = detail.originalPrice && detail.originalPrice > activePrice
    ? Math.round(((detail.originalPrice - activePrice) / detail.originalPrice) * 100)
    : 0;
  const gallery = Array.from(new Set([detail.image, ...(detail.images || []), activeImage].filter(Boolean)));

  const buildCartPayload = () => ({
    id: detail.id,
    sku: activeSku,
    variantId: selectedVariant?.vid,
    variantName: selectedVariant?.name,
    title: detail.title,
    price: activePrice,
    originalPrice: detail.originalPrice,
    image: selectedVariant?.image || activeImage || detail.image,
    category: detail.category,
  });

  const handleAdd = (openDrawer: boolean) => {
    if (loading || isVariantOutOfStock(selectedVariant)) return;
    addToCart(buildCartPayload(), quantity, openDrawer);
    if (openDrawer) onClose();
    else {
      setAdded(true);
      setTimeout(() => setAdded(false), 1500);
    }
  };

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={detail.title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-backdrop-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 relative grid grid-cols-1 md:grid-cols-2 animate-card-modal"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-10 p-2 rounded-full bg-white/95 text-slate-500 hover:text-slate-900 border border-slate-200 shadow-sm transition-colors"
          aria-label="Close modal"
          title="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <StoreProductGallery
          title={detail.title}
          activeImage={activeImage}
          images={gallery}
          onSelect={setActiveImage}
        />

        <div className="p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between pr-8">
              <span className="text-xs font-semibold uppercase tracking-widest text-primary-dark">
                {formatCategoryLabel(detail.category, 'General')}
              </span>
              <span className="text-xs font-mono text-slate-600">SKU: {activeSku}</span>
            </div>

            <h2 className="text-lg font-bold text-slate-900 leading-snug">{detail.title}</h2>
            {loadError && <p className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5" role="status"><AlertCircle className="w-4 h-4 shrink-0" />{loadError}</p>}

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-baseline gap-2 font-mono">
                <span className="text-2xl font-bold text-slate-900">{formatCurrency(activePrice)}</span>
                {detail.originalPrice && detail.originalPrice > activePrice && (
                  <span className="text-sm text-slate-600 line-through">{formatCurrency(detail.originalPrice)}</span>
                )}
              </div>
              {discountPct > 0 && (
                <span className="px-2 py-0.5 rounded bg-primary-tint text-primary-dark text-xs font-bold">
                  -{discountPct}%
                </span>
              )}
              {detail.rating ? (
                <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-slate-600">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {detail.rating.toFixed(1)}
                </span>
              ) : null}
            </div>

            {detail.description && (
              <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                {detail.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}
              </p>
            )}
          </div>

          <div className="space-y-2.5 pt-3 border-t border-slate-100">
            <ProductPurchaseOptions
              variants={detail.variants}
              selectedVariant={selectedVariant}
              onSelectVariant={(v) => {
                setSelectedVariant(v);
                if (v.image) setActiveImage(v.image);
                if (v.inventory !== undefined && v.inventory > 0 && quantity > v.inventory) setQuantity(v.inventory);
              }}
              quantity={quantity}
              onChangeQuantity={setQuantity}
              unitPrice={activePrice}
              loadingVariants={loading}
              added={added}
              onAddToCart={handleAdd}
              compact
            />
            <button
              type="button"
              onClick={() => toggleSaveProduct(detail)}
              className="w-full py-2 rounded-xl bg-slate-50 hover:bg-primary-tint border border-slate-200 text-slate-700 hover:text-primary-dark text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-primary text-primary-dark' : ''}`} />
              <span>{isSaved ? 'Saved in Wishlist' : 'Save to Wishlist'}</span>
            </button>
            <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
              <span className="flex items-center gap-1"><Truck className="w-3.5 h-3.5 text-primary-dark" /> Free shipping ${FREE_SHIPPING_THRESHOLD}+</span>
              <Link
                to={`/shop/${detail.id}`}
                onClick={onClose}
                className="inline-flex items-center gap-1 font-semibold text-primary-dark hover:underline"
              >
                Full Details <ExternalLink className="w-3 h-3" />
              </Link>
              <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-primary-dark" /> 6h protection</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
