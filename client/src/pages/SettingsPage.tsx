import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '../components/layout/PageContainer.js';
import { Button } from '../components/common/Button.js';
import { ConfirmDialog } from '../components/common/ConfirmDialog.js';
import { useNotification } from '../context/NotificationContext.js';
import { useAuth } from '../context/AuthContext.js';
import { authService, DynamicSettings } from '../services/authService.js';
import { catalogService } from '../services/catalogService.js';
import { PricingRulesDTO } from '../types/catalog.types.js';
import { Save } from 'lucide-react';
import { PricingAutomationCard } from '../components/modules/settings/PricingAutomationCard.js';
import { ApiCredentialsCards } from '../components/modules/settings/ApiCredentialsCards.js';
import { LoginSecurityCard } from '../components/modules/settings/LoginSecurityCard.js';
import { BackgroundWorkersCard } from '../components/modules/settings/BackgroundWorkersCard.js';

export const SettingsPage: React.FC = () => {
  const { showToast } = useNotification();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [cjKey, setCjKey] = useState('');
  const [cjEmail, setCjEmail] = useState('');
  const [zendropKey, setZendropKey] = useState('');
  const [balanceAlertThreshold, setBalanceAlertThreshold] = useState(100.0);
  const [saving, setSaving] = useState(false);
  const [applyingPricing, setApplyingPricing] = useState(false);
  const [totalProducts, setTotalProducts] = useState(0);
  const [confirmOut, setConfirmOut] = useState(false);

  const [pricingRules, setPricingRules] = useState<PricingRulesDTO>({
    globalMultiplier: 2.5, shippingBuffer: 3.0, charmPricingEnabled: true, charmCents: 0.99,
    minMarginPercent: 40.0, holdDurationMinutes: 360, autoDispatchEnabled: true,
    maxAutoFulfillAmount: 300.0, lowBalanceThreshold: 100.0, currencySymbol: '$',
  });

  const [security, setSecurity] = useState<DynamicSettings | null>(null);
  const [securityForm, setSecurityForm] = useState<DynamicSettings | null>(null);
  const [savingSecurity, setSavingSecurity] = useState(false);
  const isSuperadmin = user?.role === 'superadmin';

  useEffect(() => {
    authService.getSettings().then((s) => { setSecurity(s); setSecurityForm(s); }).catch(() => {});
    catalogService.getPricingRules().then((r) => {
      if (!r) return;
      setPricingRules(r);
      if (r.lowBalanceThreshold) setBalanceAlertThreshold(r.lowBalanceThreshold);
      if (r.cjApiKey) setCjKey(r.cjApiKey);
      if (r.cjEmail) setCjEmail(r.cjEmail);
      if (r.zendropKey) setZendropKey(r.zendropKey);
    }).catch(() => {});
    catalogService.getMappings(1, 1).then((res) => { if (res?.total) setTotalProducts(res.total); }).catch(() => {});
  }, []);

  const setField = <K extends keyof DynamicSettings>(key: K, value: DynamicSettings[K]) => {
    setSecurityForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSaveSecurity = async () => {
    if (!securityForm || !security) return;
    setSavingSecurity(true);
    try {
      const changed: Partial<DynamicSettings> = {};
      (Object.keys(security) as Array<keyof DynamicSettings>).forEach((k) => {
        if (security[k] !== securityForm[k]) (changed as Record<string, unknown>)[k] = securityForm[k];
      });
      if (Object.keys(changed).length > 0) {
        const updated = await authService.updateSettings(changed);
        setSecurity(updated);
        setSecurityForm(updated);
      }
    } finally { setSavingSecurity(false); }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await catalogService.savePricingRules({
        ...pricingRules, lowBalanceThreshold: balanceAlertThreshold,
        cjApiKey: cjKey, cjEmail, zendropKey,
      });
      if (securityForm && security) await handleSaveSecurity();
      showToast('success', 'Settings Saved', 'All changes applied successfully.');
    } catch (err: any) {
      showToast('error', 'Save Failed', err.message || 'Unable to save settings');
    } finally { setSaving(false); }
  };

  const handleApplyToAll = async () => {
    setApplyingPricing(true);
    try {
      const res = await catalogService.savePricingRules({
        ...pricingRules, lowBalanceThreshold: balanceAlertThreshold,
        cjApiKey: cjKey, cjEmail, zendropKey, applyToExistingMappings: true,
      });
      showToast('success', 'Prices Updated', `Recalculated ${res.updatedCount ?? totalProducts} products.`);
    } catch (err: any) {
      showToast('error', 'Failed', err.message);
    } finally { setApplyingPricing(false); }
  };

  return (
    <PageContainer
      title="Settings"
      subtitle="Pricing, API keys, security, and automation"
      action={
        <Button variant="primary" size="sm" onClick={handleSave} isLoading={saving}>
          <Save className="w-3.5 h-3.5" />
          Save Changes
        </Button>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PricingAutomationCard
          rules={pricingRules}
          onChangeRules={setPricingRules}
          onApplyToAll={handleApplyToAll}
          applyingToAll={applyingPricing}
          totalProducts={totalProducts}
        />

        <ApiCredentialsCards
          cjEmail={cjEmail} setCjEmail={setCjEmail}
          cjKey={cjKey} setCjKey={setCjKey}
          balanceAlertThreshold={balanceAlertThreshold}
          setBalanceAlertThreshold={setBalanceAlertThreshold}
          zendropKey={zendropKey} setZendropKey={setZendropKey}
        />

        <LoginSecurityCard
          security={security} securityForm={securityForm} setField={setField}
          isSuperadmin={isSuperadmin} savingSecurity={savingSecurity}
          onSaveSecurity={handleSaveSecurity} onReset={() => setSecurityForm(security)}
          onSignOut={() => setConfirmOut(true)}
        />

        <BackgroundWorkersCard />
      </div>

      <ConfirmDialog
        open={confirmOut} title="Sign out?"
        message="Your session will be cleared from this browser."
        confirmLabel="Sign out" cancelLabel="Cancel" destructive
        onCancel={() => setConfirmOut(false)}
        onConfirm={() => { setConfirmOut(false); logout(); navigate('/', { replace: true }); }}
      />
    </PageContainer>
  );
};
