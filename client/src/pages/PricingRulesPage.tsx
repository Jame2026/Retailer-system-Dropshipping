import React, { useState, useEffect, useCallback } from 'react';
import { PageContainer } from '../components/layout/PageContainer.js';
import { catalogService } from '../services/catalogService.js';
import { useNotification } from '../context/NotificationContext.js';
import { PricingHowItWorks } from '../components/modules/pricing/PricingHowItWorks.js';
import { PricingStrategyPresets, PricingStrategy } from '../components/modules/pricing/PricingStrategyPresets.js';
import { PricingSimulatorCard } from '../components/modules/pricing/PricingSimulatorCard.js';
import { PricingSettingsForm } from '../components/modules/pricing/PricingSettingsForm.js';
import { ErrorState } from '../components/common/ErrorState.js';
import { Button } from '../components/common/Button.js';
import { RotateCcw } from 'lucide-react';

export const PricingRulesPage: React.FC = () => {
  const { showToast } = useNotification();
  const [globalMultiplier, setGlobalMultiplier] = useState(2.5);
  const [shippingBuffer, setShippingBuffer] = useState(3.0);
  const [charmPricingEnabled, setCharmPricingEnabled] = useState(true);
  const [minMarginPercent, setMinMarginPercent] = useState(40.0);
  const [applyToExisting, setApplyToExisting] = useState(true);
  const [totalProducts, setTotalProducts] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [savedSnapshot, setSavedSnapshot] = useState({
    globalMultiplier: 2.5, shippingBuffer: 3.0, charmPricingEnabled: true, minMarginPercent: 40.0,
  });

  const loadRules = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [rules, mappingsRes] = await Promise.all([
        catalogService.getPricingRules(),
        catalogService.getMappings(1, 1).catch(() => null),
      ]);
      if (rules) {
        setGlobalMultiplier(rules.globalMultiplier);
        setShippingBuffer(rules.shippingBuffer);
        setCharmPricingEnabled(rules.charmPricingEnabled);
        setMinMarginPercent(rules.minMarginPercent);
        setSavedSnapshot({
          globalMultiplier: rules.globalMultiplier,
          shippingBuffer: rules.shippingBuffer,
          charmPricingEnabled: rules.charmPricingEnabled,
          minMarginPercent: rules.minMarginPercent,
        });
      }
      if (mappingsRes?.total !== undefined) setTotalProducts(mappingsRes.total);
    } catch (err: any) {
      setLoadError(err?.message || 'Unable to load pricing rules from server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const hasChanges =
    globalMultiplier !== savedSnapshot.globalMultiplier ||
    shippingBuffer !== savedSnapshot.shippingBuffer ||
    charmPricingEnabled !== savedSnapshot.charmPricingEnabled ||
    minMarginPercent !== savedSnapshot.minMarginPercent;

  const handleReset = () => {
    setGlobalMultiplier(savedSnapshot.globalMultiplier);
    setShippingBuffer(savedSnapshot.shippingBuffer);
    setCharmPricingEnabled(savedSnapshot.charmPricingEnabled);
    setMinMarginPercent(savedSnapshot.minMarginPercent);
  };

  const handleApplyStrategy = (strat: PricingStrategy) => {
    setGlobalMultiplier(strat.multiplier);
    setShippingBuffer(strat.buffer);
    setMinMarginPercent(strat.minMargin);
    showToast('info', `${strat.name} Selected`, `Applied ${strat.multiplier}x multiplier and $${strat.buffer.toFixed(2)} buffer.`);
  };

  const handleSaveRules = async () => {
    try {
      setIsSaving(true);
      const res = await catalogService.savePricingRules({
        globalMultiplier, shippingBuffer, charmPricingEnabled, minMarginPercent, applyToExistingMappings: applyToExisting,
      });
      setSavedSnapshot({ globalMultiplier, shippingBuffer, charmPricingEnabled, minMarginPercent });
      const updatedText = res.updatedCount !== undefined
        ? `Recalculated & updated prices for ${res.updatedCount} catalog items.`
        : 'Pricing rules updated.';
      showToast('success', 'Pricing Rules Saved', applyToExisting ? updatedText : 'Saved for upcoming product imports.');
    } catch (err: any) {
      showToast('error', 'Save Failed', err.message || 'Unable to save pricing rules.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <PageContainer
      title="Pricing Rules & Profit Engine"
      subtitle="Configure automated retail markups, shipping cushions, and charm pricing for store products"
      action={
        hasChanges ? (
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="w-3.5 h-3.5" /> Reset Unsaved
          </Button>
        ) : undefined
      }
    >
      <PricingHowItWorks />

      {loadError && (
        <ErrorState variant="banner" title="Pricing Sync Warning" message={loadError} onRetry={loadRules} isRetrying={loading} />
      )}

      <PricingStrategyPresets currentMultiplier={globalMultiplier} currentBuffer={shippingBuffer} onApplyStrategy={handleApplyStrategy} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {loading ? (
            <div className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ) : (
            <PricingSimulatorCard
              multiplier={globalMultiplier} buffer={shippingBuffer}
              charmPricing={charmPricingEnabled} minMarginPercent={minMarginPercent}
            />
          )}
        </div>

        <div>
          {loading ? (
            <div className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ) : (
            <PricingSettingsForm
              multiplier={globalMultiplier} onMultiplierChange={setGlobalMultiplier}
              buffer={shippingBuffer} onBufferChange={setShippingBuffer}
              charmPricing={charmPricingEnabled} onCharmPricingChange={setCharmPricingEnabled}
              minMargin={minMarginPercent} onMinMarginChange={setMinMarginPercent}
              applyToExisting={applyToExisting} onApplyToExistingChange={setApplyToExisting}
              totalProducts={totalProducts} onSave={handleSaveRules} isSaving={isSaving}
            />
          )}
        </div>
      </div>
    </PageContainer>
  );
};
