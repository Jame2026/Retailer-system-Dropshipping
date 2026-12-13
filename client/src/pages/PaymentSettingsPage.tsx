import React, { useEffect, useState } from 'react';
import { PageContainer } from '../components/layout/PageContainer.js';
import { ErrorState } from '../components/common/ErrorState.js';
import { useNotification } from '../context/NotificationContext.js';
import { usePaymentSettings } from '../hooks/usePaymentSettings.js';
import { TestModeBanner } from '../components/modules/payments/TestModeBanner.js';
import { StripeKeysForm, type KeysFormState } from '../components/modules/payments/StripeKeysForm.js';
import { WebhookInfoCard } from '../components/modules/payments/WebhookInfoCard.js';
import { ConnectionResultCard } from '../components/modules/payments/ConnectionResultCard.js';
import { GoLiveDialog } from '../components/modules/payments/GoLiveDialog.js';
import type { PaymentSettingsUpdate } from '../types/payments.types.js';

/** Admin → Payments → Settings (DS-37). */
export const PaymentSettingsPage: React.FC = () => {
  const { showToast } = useNotification();
  const { settings, webhook, loading, saving, testing, connection, error, load, save, testConnection } =
    usePaymentSettings();

  const [form, setForm] = useState<KeysFormState>({
    mode: 'test', enabled: false, currency: 'USD', statementDescriptor: '',
    publishableKey: '', secretKey: '', webhookSecret: '',
  });
  const [goLiveOpen, setGoLiveOpen] = useState(false);

  // Secrets are never returned, so those two fields always start empty.
  useEffect(() => {
    if (!settings) return;
    setForm({
      mode: settings.mode,
      enabled: settings.enabled,
      currency: settings.currency,
      statementDescriptor: settings.statementDescriptor ?? '',
      publishableKey: settings.publishableKey,
      secretKey: '',
      webhookSecret: '',
    });
  }, [settings]);

  const change = (patch: Partial<KeysFormState>) => setForm((prev) => ({ ...prev, ...patch }));

  const persist = async (confirmLive?: string) => {
    const update: PaymentSettingsUpdate = {
      mode: form.mode,
      enabled: form.enabled,
      currency: form.currency,
      statementDescriptor: form.statementDescriptor.trim() || null,
      publishableKey: form.publishableKey.trim(),
      ...(form.secretKey.trim() ? { secretKey: form.secretKey.trim() } : {}),
      ...(form.webhookSecret.trim() ? { webhookSecret: form.webhookSecret.trim() } : {}),
      ...(confirmLive ? { confirmLive } : {}),
    };
    try {
      await save(update);
      setForm((prev) => ({ ...prev, secretKey: '', webhookSecret: '' }));
      showToast('success', 'Payment settings saved', 'Checkout and the webhook now use these keys.');
    } catch (err) {
      showToast('error', 'Could not save', (err as Error).message);
    }
  };

  const handleSave = () => {
    // Going live is confirmed by typing the word, which the server also requires.
    if (form.mode === 'live' && settings?.mode !== 'live') {
      setGoLiveOpen(true);
      return;
    }
    void persist();
  };

  const handleTest = async () => {
    const result = await testConnection();
    if (result.ok) showToast('success', 'Stripe connected', `Account ${result.accountId}`);
    else showToast('error', 'Stripe rejected the key', result.error ?? 'Unknown error');
  };

  return (
    <PageContainer title="Payment settings" subtitle="Manage Stripe mode, credentials, and webhook settings.">
      <div className="space-y-6">
        {error && <ErrorState variant="banner" title="Could not load settings" message={error} onRetry={load} />}
        <TestModeBanner settings={settings} />
        <ConnectionResultCard result={connection} />

        {loading && !settings ? (
          <p className="text-sm text-slate-500">Loading payment settings…</p>
        ) : settings ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <StripeKeysForm
              settings={settings}
              form={form}
              onChange={change}
              onSave={handleSave}
              onTest={handleTest}
              saving={saving}
              testing={testing}
            />
            <WebhookInfoCard webhook={webhook} />
          </div>
        ) : null}
      </div>

      <GoLiveDialog
        open={goLiveOpen}
        busy={saving}
        onCancel={() => setGoLiveOpen(false)}
        onConfirm={(word) => {
          setGoLiveOpen(false);
          void persist(word);
        }}
      />
    </PageContainer>
  );
};

export default PaymentSettingsPage;
