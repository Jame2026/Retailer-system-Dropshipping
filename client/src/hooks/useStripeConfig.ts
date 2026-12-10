import { useEffect, useState } from 'react';
import { loadPaymentConfig, type StorePaymentConfig } from '../lib/stripe.js';

/** The store's payment configuration, fetched once and shared (DS-37). */
export function useStripeConfig() {
  const [config, setConfig] = useState<StorePaymentConfig | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    loadPaymentConfig()
      .then((value) => {
        if (active) setConfig(value);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { config, loading };
}
