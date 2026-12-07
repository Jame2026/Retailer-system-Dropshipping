import { useState, useEffect, useCallback, useRef } from 'react';
import { catalogService } from '../services/catalogService.js';
import { ProductItem, ProductVariantOption } from '../components/storefront/ProductCard.js';

export function useProductDetail(id?: string) {
  const [product, setProduct] = useState<ProductItem | null>(null);
  const [related, setRelated] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariantOption | null>(null);
  const [activeImage, setActiveImage] = useState('');
  const [quantity, setQuantity] = useState(1);
  const reqIdRef = useRef(0);

  const loadProduct = useCallback(async (forceRefresh = false) => {
    if (!id) return;
    const currentReq = ++reqIdRef.current;
    setLoading(true);
    setError(null);
    setSelectedVariant(null);
    setQuantity(1);
    try {
      const res = await catalogService.getStorefrontProductById(id, forceRefresh);
      if (reqIdRef.current !== currentReq) return;
      setProduct(res);
      if (!res) return;

      setActiveImage(res.image);
      if (res.variants?.length) {
        const firstAvailable = res.variants.find((v) => (v.inventory ?? 1) > 0) || res.variants[0];
        setSelectedVariant(firstAvailable);
        if (firstAvailable.image) setActiveImage(firstAvailable.image);
      }

      const relRes = await catalogService.getStorefrontProducts({
        category: res.category || undefined,
        limit: 5,
      });
      if (reqIdRef.current !== currentReq) return;
      const sameCategory = (relRes.items || []).filter((p) => p.id !== id).slice(0, 4);
      if (sameCategory.length > 0) {
        setRelated(sameCategory);
      } else {
        const fallbackRes = await catalogService.getStorefrontProducts({ limit: 5 });
        if (reqIdRef.current !== currentReq) return;
        setRelated((fallbackRes.items || []).filter((p) => p.id !== id).slice(0, 4));
      }
    } catch (err: any) {
      if (reqIdRef.current !== currentReq) return;
      setError(err?.message || 'Unable to load product details right now.');
    } finally {
      if (reqIdRef.current === currentReq) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProduct(false);
  }, [loadProduct]);

  return {
    product, related, loading, error, selectedVariant, setSelectedVariant,
    activeImage, setActiveImage, quantity, setQuantity, loadProduct,
  };
}
