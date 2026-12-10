import { useState, useEffect, useCallback, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { catalogService } from '../services/catalogService.js';
import { ProductItem, ProductVariantOption } from '../components/storefront/ProductCard.js';
import { queryKeys } from '../query/queryKeys.js';

interface ProductDetailData {
  product: ProductItem | null;
  related: ProductItem[];
}

export function useProductDetail(id?: string) {
  const [selectedVariant, setSelectedVariant] = useState<ProductVariantOption | null>(null);
  const [activeImage, setActiveImage] = useState('');
  const [quantity, setQuantity] = useState(1);
  const initializedRef = useRef<string | null>(null);
  const forceRefreshRef = useRef(false);

  const { data, isLoading, error, refetch } = useQuery<ProductDetailData>({
    queryKey: queryKeys.catalog.storefrontProduct(id || ''),
    queryFn: async () => {
      if (!id) return { product: null, related: [] };
      const forceRefresh = forceRefreshRef.current;
      forceRefreshRef.current = false;
      const res = await catalogService.getStorefrontProductById(id, forceRefresh);
      if (!res) return { product: null, related: [] };

      let related: ProductItem[] = [];
      try {
        const relRes = await catalogService.getStorefrontProducts({ category: res.category || undefined, limit: 5 }, forceRefresh);
        const same = (relRes.items || []).filter((p) => p.id !== id).slice(0, 4);
        if (same.length > 0) related = same;
        else {
          const fallbackRes = await catalogService.getStorefrontProducts({ limit: 5 }, forceRefresh);
          related = (fallbackRes.items || []).filter((p) => p.id !== id).slice(0, 4);
        }
      } catch {
        related = [];
      }
      return { product: res, related };
    },
    enabled: !!id,
  });

  const product = data?.product ?? null;
  const related = data?.related ?? [];

  useEffect(() => {
    initializedRef.current = null;
  }, [id]);

  useEffect(() => {
    if (!product || !id || product.id !== id || initializedRef.current === id) return;
    initializedRef.current = id;
    const firstAvailable = product.variants?.length
      ? (product.variants.find((v) => (v.inventory ?? 1) > 0) || product.variants[0])
      : null;
    setSelectedVariant(firstAvailable);
    setActiveImage(firstAvailable?.image || product.image);
    setQuantity(1);
  }, [product, id]);

  const loadProduct = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) forceRefreshRef.current = true;
    await refetch();
  }, [refetch]);

  return {
    product,
    related,
    loading: isLoading,
    error: (error as Error | null)?.message ?? null,
    selectedVariant,
    setSelectedVariant,
    activeImage,
    setActiveImage,
    quantity,
    setQuantity,
    loadProduct,
  };
}
