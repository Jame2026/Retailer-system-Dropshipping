import React from 'react';
import { Card } from '../../common/Card.js';
import { Input } from '../../common/Input.js';
import { Select } from '../../common/Select.js';
import { Button } from '../../common/Button.js';
import { KeyRound, RefreshCw } from 'lucide-react';
import { SecretKeyField } from './SecretKeyField.js';
import type { PaymentSettings } from '../../../types/payments.types.js';

export interface KeysFormState {
  mode: 'test' | 'live';
  enabled: boolean;
  currency: string;
  statementDescriptor: string;
  publishableKey: string;
  secretKey: string;
  webhookSecret: string;
}

export interface StripeKeysFormProps {
  settings: PaymentSettings;
  form: KeysFormState;
  onChange: (patch: Partial<KeysFormState>) => void;
  onSave: () => void;
  onTest: () => void;
  saving: boolean;
  testing: boolean;
}

/** Keys, mode and switches for the Stripe account (DS-37). */
export const StripeKeysForm: React.FC<StripeKeysFormProps> = ({
  settings, form, onChange, onSave, onTest, saving, testing,
}) => {
  const prefix = form.mode === 'live' ? 'live' : 'test';

  return (
    <Card className="space-y-5">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-primary-tint"><KeyRound className="w-4 h-4 text-primary-dark" /></div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Stripe keys</h3>
            <p className="text-[11px] text-slate-500">From Stripe Dashboard → Developers → API keys</p>
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onTest} isLoading={testing}>
          <RefreshCw className="w-3 h-3" /> Test connection
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Select
          label="Mode"
          value={form.mode}
          onChange={(e) => onChange({ mode: e.target.value as 'test' | 'live' })}
          options={[{ value: 'test', label: 'Test — no real money' }, { value: 'live', label: 'Live — real cards' }]}
        />
        <Select
          label="Payments"
          value={form.enabled ? 'on' : 'off'}
          onChange={(e) => onChange({ enabled: e.target.value === 'on' })}
          options={[{ value: 'on', label: 'Accepting payments' }, { value: 'off', label: 'Switched off' }]}
        />
      </div>

      <Input
        label="Publishable key"
        value={form.publishableKey}
        onChange={(e) => onChange({ publishableKey: e.target.value })}
        placeholder={`pk_${prefix}_...`}
        className="font-mono"
        helperText="Safe to send to the browser — the checkout form loads with it."
      />

      <SecretKeyField
        label="Secret key"
        value={form.secretKey}
        onChange={(v) => onChange({ secretKey: v })}
        stored={settings.secretKey}
        placeholder={`sk_${prefix}_...`}
        helper="Stored encrypted (AES-256-GCM). It is never sent back to this page."
      />

      <SecretKeyField
        label="Webhook signing secret"
        value={form.webhookSecret}
        onChange={(v) => onChange({ webhookSecret: v })}
        stored={settings.webhookSecret}
        placeholder="whsec_..."
        helper="From the webhook endpoint you add in Stripe, or from `stripe listen`."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Select
          label="Currency"
          value={form.currency}
          onChange={(e) => onChange({ currency: e.target.value })}
          options={[{ value: 'USD', label: 'USD — US Dollar' }]}
        />
        <Input
          label="Statement descriptor suffix"
          value={form.statementDescriptor}
          maxLength={22}
          onChange={(e) => onChange({ statementDescriptor: e.target.value })}
          placeholder="ORDER"
          helperText="Appended to your Stripe account's own prefix on the customer's statement. Prefix and suffix together must fit in 22 characters, or Stripe rejects the payment."
        />
      </div>

      {!settings.encryptionConfigured && (
        <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          <span className="font-bold">PAYMENT_SETTINGS_ENCRYPTION_KEY is not set.</span> Keys cannot be
          saved until it is. Generate one with <code className="font-mono">npm run payments:key --prefix server</code>.
        </p>
      )}

      <div className="flex justify-end">
        <Button variant="primary" size="sm" onClick={onSave} isLoading={saving}>Save payment settings</Button>
      </div>
    </Card>
  );
};
