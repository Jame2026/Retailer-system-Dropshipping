import { useCallback, useEffect, useState } from 'react';
import { loadPaymentConfig, type StorePaymentConfig } from '../lib/stripe.js';

/** The store's payment configuration, fetched once and shared (DS-37). */
export function useStripeConfig(refreshOnOpen = false) {
  const [config, setConfig] = useState<StorePaymentConfig | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback((force = false) => {
    setLoading(true);
    return loadPaymentConfig(force)
      .then((value) => {
        setConfig(value);
        return value;
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadPaymentConfig(refreshOnOpen)
      .then((value) => {
        if (active) setConfig(value);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshOnOpen]);

  return { config, loading, reload };
}
