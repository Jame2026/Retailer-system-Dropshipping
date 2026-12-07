import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { PageContainer } from '../components/layout/PageContainer.js';
import { Button } from '../components/common/Button.js';
import { ConfirmDialog } from '../components/common/ConfirmDialog.js';
import { ErrorState } from '../components/common/ErrorState.js';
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
import { TeamManagementCard } from '../components/modules/settings/TeamManagementCard.js';

export const SettingsPage: React.FC = () => {
  const { showToast } = useNotification();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [cjKey, setCjKey] = useState('');
  const [cjKeyConfigured, setCjKeyConfigured] = useState(false);
  const [cjKeyMasked, setCjKeyMasked] = useState('');
  const [cjEmail, setCjEmail] = useState('');
  const [zendropKey, setZendropKey] = useState('');
  const [zendropConfigured, setZendropConfigured] = useState(false);
  const [zendropMasked, setZendropMasked] = useState('');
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
  const [loadError, setLoadError] = useState<string | null>(null);
  const isSuperadmin = user?.role === 'superadmin';

  useEffect(() => {
    if (location.hash) {
      const el = document.getElementById(location.hash.slice(1));
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

  const loadSettings = useCallback(() => {
    setLoadError(null);
    authService.getSettings().then((s) => { setSecurity(s); setSecurityForm(s); }).catch((err: any) => {
      setLoadError(err?.message || 'Unable to load settings from server.');
    });
    catalogService.getPricingRules().then((r) => {
      if (!r) return;
      setPricingRules(r);
      if (r.lowBalanceThreshold) setBalanceAlertThreshold(r.lowBalanceThreshold);
      if (r.cjEmail) setCjEmail(r.cjEmail);
      setCjKeyConfigured(Boolean(r.cjApiKeyConfigured));
      setCjKeyMasked(r.cjApiKeyMasked || '');
      setZendropConfigured(Boolean(r.zendropKeyConfigured));
      setZendropMasked(r.zendropKeyMasked || '');
    }).catch((err: any) => {
      setLoadError((prev) => prev || err?.message || 'Unable to load pricing configuration.');
    });
    catalogService.getMappings(1, 1).then((res) => { if (res?.total) setTotalProducts(res.total); }).catch(() => {});
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const setField = <K extends keyof DynamicSettings>(key: K, value: DynamicSettings[K]) => {
    setSecurityForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const applySecurityChanges = async (): Promise<boolean> => {
    if (!securityForm || !security) return false;
    const changed: Partial<DynamicSettings> = {};
    (Object.keys(security) as Array<keyof DynamicSettings>).forEach((k) => {
      if (security[k] !== securityForm[k]) (changed as Record<string, unknown>)[k] = securityForm[k];
    });
    if (Object.keys(changed).length === 0) return false;
    const updated = await authService.updateSettings(changed);
    setSecurity(updated);
    setSecurityForm(updated);
    return true;
  };

  const handleSaveSecurity = async () => {
    setSavingSecurity(true);
    try {
      const updated = await applySecurityChanges();
      showToast(updated ? 'success' : 'info', updated ? 'Security Updated' : 'No Changes', updated ? 'Authentication limits updated.' : 'Security settings are already up to date.');
    } catch (err: any) {
      showToast('error', 'Security Update Failed', err?.message || 'Unable to save security settings.');
    } finally {
      setSavingSecurity(false);
    }
  };

  const buildPayload = () => ({
    ...pricingRules,
    lowBalanceThreshold: balanceAlertThreshold,
    cjEmail,
    ...(cjKey.trim() ? { cjApiKey: cjKey.trim() } : {}),
    ...(zendropKey.trim() ? { zendropKey: zendropKey.trim() } : {}),
  });

  const handleSave = async () => {
    setSaving(true);
    try {
      await catalogService.savePricingRules(buildPayload());
      if (isSuperadmin) await applySecurityChanges();
      if (cjKey.trim()) { setCjKeyConfigured(true); setCjKeyMasked(`••••${cjKey.trim().slice(-4)}`); setCjKey(''); }
      if (zendropKey.trim()) { setZendropConfigured(true); setZendropMasked(`••••${zendropKey.trim().slice(-4)}`); setZendropKey(''); }
      window.dispatchEvent(new Event('voisen_cj_updated'));
      showToast('success', 'Settings Saved', 'All changes applied successfully.');
    } catch (err: any) {
      showToast('error', 'Save Failed', err.message || 'Unable to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleApplyToAll = async () => {
    setApplyingPricing(true);
    try {
      const res = await catalogService.savePricingRules({ ...buildPayload(), applyToExistingMappings: true });
      showToast('success', 'Prices Updated', `Recalculated ${res.updatedCount ?? totalProducts} products.`);
    } catch (err: any) {
      showToast('error', 'Failed', err.message);
    } finally {
      setApplyingPricing(false);
    }
  };

  return (
    <PageContainer
      title="Settings"
      subtitle="Pricing, API keys, security, and team permissions"
      action={
        <Button variant="primary" size="sm" onClick={handleSave} isLoading={saving}>
          <Save className="w-3.5 h-3.5" /> Save Changes
        </Button>
      }
    >
      <div className="space-y-6">
        {loadError && (
          <ErrorState variant="banner" title="Settings Load Issue" message={loadError} onRetry={loadSettings} />
        )}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div id="automation">
          <PricingAutomationCard rules={pricingRules} onChangeRules={setPricingRules} onApplyToAll={handleApplyToAll} applyingToAll={applyingPricing} totalProducts={totalProducts} />
        </div>

        <ApiCredentialsCards
          cjEmail={cjEmail} setCjEmail={setCjEmail} cjKey={cjKey} setCjKey={setCjKey}
          cjKeyConfigured={cjKeyConfigured} cjKeyMasked={cjKeyMasked}
          balanceAlertThreshold={balanceAlertThreshold} setBalanceAlertThreshold={setBalanceAlertThreshold}
          zendropKey={zendropKey} setZendropKey={setZendropKey}
          zendropConfigured={zendropConfigured} zendropMasked={zendropMasked}
        />

        <LoginSecurityCard
          security={security} securityForm={securityForm} setField={setField} isSuperadmin={isSuperadmin}
          savingSecurity={savingSecurity} onSaveSecurity={handleSaveSecurity} onReset={() => setSecurityForm(security)}
          onSignOut={() => setConfirmOut(true)}
        />

        <BackgroundWorkersCard />

        <TeamManagementCard isSuperadmin={isSuperadmin} />
        </div>
      </div>

      <ConfirmDialog
        open={confirmOut} title="Sign out?" message="Your session will be cleared from this browser."
        confirmLabel="Sign out" cancelLabel="Cancel" destructive
        onCancel={() => setConfirmOut(false)}
        onConfirm={() => { setConfirmOut(false); logout(); navigate('/admin/login', { replace: true }); }}
      />
    </PageContainer>
  );
};
