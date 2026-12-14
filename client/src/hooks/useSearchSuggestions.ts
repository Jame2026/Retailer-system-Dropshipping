import { useEffect, useState } from 'react';
import { catalogService } from '../services/catalogService.js';
import type { ProductItem } from '../components/storefront/ProductCard.js';

/** Debounced product suggestions for the header search box (min 2 characters). */
export function useSearchSuggestions(term: string, enabled: boolean) {
  const [items, setItems] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = term.trim();
    if (!enabled || q.length < 2) {
      setItems([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const id = window.setTimeout(async () => {
      try {
        const res = await catalogService.getStorefrontProducts({ search: q, limit: 5, page: 1 });
        if (!cancelled) setItems(res.items || []);
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [term, enabled]);

  return { items, loading };
}