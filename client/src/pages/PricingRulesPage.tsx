import { PageContainer } from "../components/layout/PageContainer";
import { catalogService } from "../services/catalogService";
import { useNotification } from "../context/NotificationContext";
import { PricingHowItWorks } from "../components/modules/pricing/PricingHowItWorks";
import { PricingStrategyPresets, PricingStrategy } from "../components/modules/pricing/PricingStrategyPresets";
import { PricingSimulatorCard } from "../components/modules/pricing/PricingSimulatorCard";
import { PricingSettingsForm } from "../components/modules/pricing/PricingSettingsForm";
import { createSignal, createEffect, ParentComponent } from "solid-js";
export const PricingRulesPage: ParentComponent = () => {
  const {
    showToast
  } = useNotification();
  const [globalMultiplier, setGlobalMultiplier] = createSignal(2.5);
  const [shippingBuffer, setShippingBuffer] = createSignal(3.0);
  const [charmPricingEnabled, setCharmPricingEnabled] = createSignal(true);
  const [minMarginPercent, setMinMarginPercent] = createSignal(40.0);
  const [applyToExisting, setApplyToExisting] = createSignal(true);
  const [totalProducts, setTotalProducts] = createSignal(0);
  const [isSaving, setIsSaving] = createSignal(false);
  createEffect(() => {
    catalogService.getPricingRules().then(rules => {
      if (rules) {
        setGlobalMultiplier(rules.globalMultiplier);
        setShippingBuffer(rules.shippingBuffer);
        setCharmPricingEnabled(rules.charmPricingEnabled);
        setMinMarginPercent(rules.minMarginPercent);
      }
    }).catch(() => {});
    catalogService.getMappings(1, 1).then(res => {
      if (res?.total) setTotalProducts(res.total);
    }).catch(() => {});
  });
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
        globalMultiplier: globalMultiplier(),
        shippingBuffer: shippingBuffer(),
        charmPricingEnabled: charmPricingEnabled(),
        minMarginPercent: minMarginPercent(),
        applyToExistingMappings: applyToExisting()
      });
      const updatedText = res.updatedCount !== undefined ? `Recalculated & updated prices for ${res.updatedCount} active catalog items!` : 'Pricing rules updated.';
      showToast('success', 'Pricing Rules Saved', applyToExisting() ? updatedText : 'Saved to database for upcoming product imports.');
    } catch (err: any) {
      showToast('error', 'Save Failed', err.message || 'Unable to save pricing rules.');
    } finally {
      setIsSaving(false);
    }
  };
  return <PageContainer title="Pricing Rules & Profit Engine" subtitle="Configure automated retail markups, shipping cushions, and charm pricing for your store products">
      <PricingHowItWorks />

      <PricingStrategyPresets currentMultiplier={globalMultiplier()} currentBuffer={shippingBuffer()} onApplyStrategy={handleApplyStrategy} />

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="lg:col-span-2 space-y-4">
          <PricingSimulatorCard multiplier={globalMultiplier()} buffer={shippingBuffer()} charmPricing={charmPricingEnabled()} minMarginPercent={minMarginPercent()} />
        </div>

        <div>
          <PricingSettingsForm multiplier={globalMultiplier()} onMultiplierChange={setGlobalMultiplier} buffer={shippingBuffer()} onBufferChange={setShippingBuffer} charmPricing={charmPricingEnabled()} onCharmPricingChange={setCharmPricingEnabled} minMargin={minMarginPercent()} onMinMarginChange={setMinMarginPercent} applyToExisting={applyToExisting()} onApplyToExistingChange={setApplyToExisting} totalProducts={totalProducts()} onSave={handleSaveRules} isSaving={isSaving()} />
        </div>
      </div>
    </PageContainer>;
};
