import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Heart, ShieldCheck, Truck, ExternalLink } from 'lucide-react';
import { catalogService } from '../../services/catalogService.js';
import { useCart } from '../../context/CartContext.js';
import { useSavedProducts } from '../../context/SavedProductsContext.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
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
    catalogService
      .getStorefrontProductById(product.id)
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
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [isOpen, product]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isSaved = isProductSaved(product.id || product.sku);
  const activePrice = selectedVariant?.price ?? detail.price ?? product.price;
  const activeSku = selectedVariant?.sku || detail.sku || product.sku;
  const gallery = Array.from(new Set([activeImage, detail.image, ...(detail.images || [])].filter(Boolean)));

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
    addToCart(buildCartPayload(), quantity, openDrawer);
    if (openDrawer) {
      onClose();
    } else {
      setAdded(true);
      setTimeout(() => setAdded(false), 1500);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-xs animate-backdrop-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-zinc-200 relative grid grid-cols-1 md:grid-cols-2 animate-card-modal"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-10 p-2 rounded-full bg-white/95 text-zinc-500 hover:text-zinc-900 border border-zinc-200 shadow-xs transition-colors"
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
              <span className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
                {detail.category || 'General'}
              </span>
              <span className="text-[11px] font-mono text-zinc-400">SKU: {activeSku}</span>
            </div>

            <h2 className="text-lg font-bold text-zinc-900 leading-snug">{detail.title}</h2>

            <div className="flex items-baseline gap-2.5 font-mono">
              <span className="text-2xl font-bold text-zinc-900">{formatCurrency(activePrice)}</span>
              {detail.originalPrice && detail.originalPrice > activePrice && (
                <span className="text-sm text-zinc-400 line-through">{formatCurrency(detail.originalPrice)}</span>
              )}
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
                if (v.inventory !== undefined && v.inventory > 0 && quantity > v.inventory) {
                  setQuantity(v.inventory);
                }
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
              onClick={() => toggleSaveProduct(product)}
              className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-rose-500 text-rose-500' : ''}`} />
              <span>{isSaved ? 'Saved in Wishlist' : 'Save to Wishlist'}</span>
            </button>
            <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1">
              <span className="flex items-center gap-1"><Truck className="w-3.5 h-3.5 text-zinc-700" /> Free shipping $75+</span>
              <Link
                to={`/shop/${detail.id}`}
                onClick={onClose}
                className="inline-flex items-center gap-1 font-semibold text-zinc-900 hover:underline"
              >
                Full Details <ExternalLink className="w-3 h-3" />
              </Link>
              <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-zinc-700" /> 6h protection</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
