import React, { useEffect, useState } from 'react';
import { NavLink, useParams } from 'react-router-dom';
import { ArrowLeft, Heart, Share2, ShieldCheck, Truck } from 'lucide-react';
import { catalogService } from '../../services/catalogService.js';
import { useCart } from '../../context/CartContext.js';
import { useSavedProducts } from '../../context/SavedProductsContext.js';
import { useNotification } from '../../context/NotificationContext.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { ProductCard, ProductItem, ProductVariantOption } from '../../components/storefront/ProductCard.js';
import { ProductPurchaseOptions } from '../../components/storefront/ProductPurchaseOptions.js';
import { StoreProductGallery } from '../../components/storefront/StoreProductGallery.js';
import { ProductDetailSkeleton } from '../../components/common/ProductDetailSkeleton.js';
import { FloatingActions } from '../../components/storefront/FloatingActions.js';

export const StoreProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { addToCart } = useCart();
  const { isProductSaved, toggleSaveProduct } = useSavedProducts();
  const { showToast } = useNotification();

  const [product, setProduct] = useState<ProductItem | null>(null);
  const [related, setRelated] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariantOption | null>(null);
  const [activeImage, setActiveImage] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!id) return;
    let mounted = true;
    setLoading(true);
    setSelectedVariant(null);
    setQuantity(1);

    catalogService
      .getStorefrontProductById(id)
      .then((res) => {
        if (!mounted) return;
        setProduct(res);
        if (res) {
          setActiveImage(res.image);
          if (res.variants?.length) {
            const firstAvailable = res.variants.find((v) => (v.inventory ?? 1) > 0) || res.variants[0];
            setSelectedVariant(firstAvailable);
            if (firstAvailable.image) setActiveImage(firstAvailable.image);
          }
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    catalogService
      .getStorefrontProducts({ limit: 4 })
      .then((res) => {
        if (mounted) setRelated((res.items || []).filter((p) => p.id !== id).slice(0, 4));
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, [id]);

  if (loading) {
    return (
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        <ProductDetailSkeleton />
      </main>
    );
  }

  if (!product) {
    return (
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-black text-[#1F1C18]">Product not found</h1>
        <p className="text-sm text-[#6B655B]">This item may have moved or is temporarily unavailable.</p>
        <NavLink to="/shop" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0E8478] text-white text-xs font-bold">
          <ArrowLeft className="w-4 h-4" /> Back to Shop
        </NavLink>
      </main>
    );
  }

  const isSaved = isProductSaved(product.id || product.sku);
  const activePrice = selectedVariant?.price ?? product.price;
  const activeSku = selectedVariant?.sku || product.sku;
  const gallery = Array.from(new Set([activeImage, product.image, ...(product.images || [])].filter(Boolean)));

  const handleAdd = (openDrawer: boolean) => {
    addToCart(
      {
        id: product.id,
        sku: activeSku,
        variantId: selectedVariant?.vid,
        variantName: selectedVariant?.name,
        title: product.title,
        price: activePrice,
        originalPrice: product.originalPrice,
        image: selectedVariant?.image || activeImage || product.image,
        category: product.category,
      },
      quantity,
      openDrawer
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
    <>
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-8 py-8 space-y-12 animate-page-in">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500">
        <div className="flex items-center gap-2">
          <NavLink to="/" className="hover:text-zinc-900">Home</NavLink>
          <span>/</span>
          <NavLink to="/shop" className="hover:text-zinc-900">Shop</NavLink>
          <span>/</span>
          <span className="font-semibold text-zinc-900 line-clamp-1">{product.title}</span>
        </div>
        <button type="button" onClick={handleShare} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 hover:border-zinc-900 font-semibold text-zinc-900">
          <Share2 className="w-3.5 h-3.5 text-zinc-700" /> Share
        </button>
      </div>

      <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden grid grid-cols-1 lg:grid-cols-2">
        <StoreProductGallery title={product.title} activeImage={activeImage || product.image} images={gallery} onSelect={setActiveImage} />

        <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold uppercase tracking-widest text-[#0E8478]">{product.category}</span>
              <span className="font-mono text-slate-400">SKU: {activeSku}</span>
            </div>
            <h1 className="text-2xl font-bold text-zinc-900 leading-snug">{product.title}</h1>
            <div className="flex items-baseline gap-3 font-mono">
              <span className="text-3xl font-bold text-zinc-900">{formatCurrency(activePrice)}</span>
              {product.originalPrice && product.originalPrice > activePrice && (
                <span className="text-sm text-zinc-400 line-through">{formatCurrency(product.originalPrice)}</span>
              )}
            </div>

            {product.description && (
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-5">
                {product.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}
              </p>
            )}
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-100">
            <ProductPurchaseOptions
              variants={product.variants}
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
              added={added}
              onAddToCart={handleAdd}
            />
            <button type="button" onClick={() => toggleSaveProduct(product)} className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5">
              <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-rose-500 text-rose-500' : ''}`} />
              <span>{isSaved ? 'Saved in Wishlist' : 'Save to Wishlist'}</span>
            </button>
            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
              <span className="flex items-center gap-1"><Truck className="w-3.5 h-3.5 text-[#0E8478]" /> Free shipping $75+</span>
              <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-[#0E8478]" /> 6-hour order protection</span>
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">You Might Also Like</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((item) => <ProductCard key={item.id} product={item} />)}
          </div>
        </section>
      )}
    </main>
    <FloatingActions />
    </>
  );
};
