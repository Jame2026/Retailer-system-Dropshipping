import { useCallback, useEffect, useState } from 'react';
import { paymentsAdminService } from '../services/paymentsAdminService.js';
import { resetPaymentConfig } from '../lib/stripe.js';
import type {
  ConnectionResult,
  PaymentSettings,
  PaymentSettingsUpdate,
  WebhookInfo,
} from '../types/payments.types.js';

/** Loads and saves the Stripe settings for the admin Payments page (DS-37). */
export function usePaymentSettings() {
  const [settings, setSettings] = useState<PaymentSettings | null>(null);
  const [webhook, setWebhook] = useState<WebhookInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [connection, setConnection] = useState<ConnectionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, w] = await Promise.all([
        paymentsAdminService.getSettings(),
        paymentsAdminService.getWebhookInfo(),
      ]);
      setSettings(s);
      setWebhook(w);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = useCallback(async (update: PaymentSettingsUpdate) => {
    setSaving(true);
    try {
      const next = await paymentsAdminService.updateSettings(update);
      setSettings(next);
      resetPaymentConfig();
      // The signing secret may have changed, so the webhook card is refetched.
      setWebhook(await paymentsAdminService.getWebhookInfo());
      return next;
    } finally {
      setSaving(false);
    }
  }, []);

  const testConnection = useCallback(async () => {
    setTesting(true);
    try {
      const result = await paymentsAdminService.testConnection();
      setConnection(result);
      return result;
    } finally {
      setTesting(false);
    }
  }, []);

  return { settings, webhook, loading, saving, testing, connection, error, load, save, testConnection };
}
