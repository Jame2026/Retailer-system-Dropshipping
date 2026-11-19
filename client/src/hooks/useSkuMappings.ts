import { createEffect, createSignal } from 'solid-js';
import { catalogService } from '../services/catalogService';
import { SkuMapping } from '../types/catalog.types';
export function useSkuMappings(page = 1, limit = 50) {
  const [mappings, setMappings] = createSignal<SkuMapping[]>([]);
  const [total, setTotal] = createSignal(0);
  const [loading, setLoading] = createSignal(true);
  const [error, setError] = createSignal<string | null>(null);
  const fetchMappings = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await catalogService.getMappings(page, limit);
      setMappings(data.items || []);
      setTotal(data.total || 0);
    } catch (err: any) {
      setError(err.message || 'Failed to load SKU mappings');
    } finally {
      setLoading(false);
    }
  };
  createEffect(fetchMappings);
  return {
    mappings,
    total,
    loading,
    error,
    refresh: fetchMappings
  };
}
