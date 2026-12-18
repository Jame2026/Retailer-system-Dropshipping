import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageContainer } from '../components/layout/PageContainer.js';
import { shippingService, ShippingOption } from '../services/shippingService.js';
import { useDebounce } from '../hooks/useDebounce.js';
import { Card } from '../components/common/Card.js';
import { Button } from '../components/common/Button.js';
import { ErrorState } from '../components/common/ErrorState.js';
import { useNotification } from '../context/NotificationContext.js';
import { Truck, Globe } from 'lucide-react';
import { ShippingHowItWorks } from '../components/modules/shipping/ShippingHowItWorks.js';
import { ShippingSummaryStats } from '../components/modules/shipping/ShippingSummaryStats.js';
import { ShippingOptionCard } from '../components/modules/shipping/ShippingOptionCard.js';
import { ShippingProfitCalculator } from '../components/modules/shipping/ShippingProfitCalculator.js';
import { ShippingFilterTabs, ShippingFilterType } from '../components/modules/shipping/ShippingFilterTabs.js';
import { ShippingProductPicker, SelectedProductInfo } from '../components/modules/shipping/ShippingProductPicker.js';

const COUNTRIES = [
  { code: 'US', name: 'United States' }, { code: 'GB', name: 'United Kingdom' },
  { code: 'CA', name: 'Canada' }, { code: 'AU', name: 'Australia' },
  { code: 'DE', name: 'Germany' }, { code: 'FR', name: 'France' },
  { code: 'IT', name: 'Italy' }, { code: 'ES', name: 'Spain' },
  { code: 'NL', name: 'Netherlands' }, { code: 'JP', name: 'Japan' },
  { code: 'SG', name: 'Singapore' }, { code: 'NZ', name: 'New Zealand' },
];

export const ShippingPage: React.FC = () => {
  const { showToast } = useNotification();
  const [searchParams] = useSearchParams();
  const initialVid = searchParams.get('vid') || '';
  const [country, setCountry] = useState(searchParams.get('country')?.toUpperCase() || 'US');
  const [selectedProduct, setSelectedProduct] = useState<SelectedProductInfo>({
    vid: initialVid || '2610300340461623900',
    name: initialVid ? `Custom Variant (${initialVid.slice(0, 12)})` : 'RGB Atmosphere Lamp',
    cost: 8.5,
  });
  const [customVid, setCustomVid] = useState(initialVid);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [rates, setRates] = useState<ShippingOption[]>([]);
  const [selectedRate, setSelectedRate] = useState<ShippingOption | null>(null);
  const [filter, setFilter] = useState<ShippingFilterType>('all');
  const [sortBy, setSortBy] = useState<'cheapest' | 'fastest'>('cheapest');

  const debouncedVid = useDebounce(selectedProduct.vid, 450);

  const countryOptions = useMemo(() => {
    if (!country || COUNTRIES.some((c) => c.code === country)) return COUNTRIES;
    return [{ code: country, name: country }, ...COUNTRIES];
  }, [country]);

  const handleCalculate = async () => {
    try {
      setLoading(true);
      setError('');
      const results = await shippingService.calculateFreight({
        startCountryCode: 'CN',
        endCountryCode: country,
        products: [{ vid: selectedProduct.vid, pid: selectedProduct.pid, sku: selectedProduct.sku, quantity: Number(quantity) || 1 }],
      });
      setRates(results);
      setSelectedRate(results[0] ?? null);
      showToast('success', 'Rates Calculated', `Found ${results.length} carrier lines for ${country}.`);
    } catch (err: any) {
      const msg = err?.message || 'Unable to fetch shipping rates.';
      setError(msg);
      showToast('error', 'Calculation Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleCalculate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country, debouncedVid, selectedProduct.pid]);

  const filteredRates = useMemo(() => {
    const base = rates.filter((r) => {
      if (filter === 'fast') return (r.maxDays ?? 20) <= 9;
      if (filter === 'postal') return r.carrierCategory === 'postal' || /usps|postal/i.test(r.logisticName);
      if (filter === 'express') return r.carrierCategory === 'express' || /dhl|express/i.test(r.logisticName);
      if (filter === 'budget') return r.totalFee < 20;
      return true;
    });
    return [...base].sort((a, b) =>
      sortBy === 'fastest' ? (a.maxDays ?? 99) - (b.maxDays ?? 99) : a.totalFee - b.totalFee
    );
  }, [rates, filter, sortBy]);

  const filterCounts = useMemo(() => ({
    all: rates.length,
    fast: rates.filter((r) => (r.maxDays ?? 20) <= 9).length,
    postal: rates.filter((r) => r.carrierCategory === 'postal' || /usps|postal/i.test(r.logisticName)).length,
    express: rates.filter((r) => r.carrierCategory === 'express' || /dhl|express/i.test(r.logisticName)).length,
    budget: rates.filter((r) => r.totalFee < 20).length,
  }), [rates]);

  return (
    <PageContainer title="Shipping & Freight Calculator" subtitle="Check live carrier delivery speeds, supplier freight costs, and retail profit margins">
      <ShippingHowItWorks />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-4">
          <Card className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <Globe className="w-4 h-4 text-primary-dark" />
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Destination &amp; Product</h2>
            </div>

            <div>
              <label htmlFor="shipping-country" className="block text-xs font-semibold text-slate-700 mb-1">Destination Country</label>
              <select
                id="shipping-country"
                value={country} onChange={(e) => setCountry(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary font-medium"
              >
                {countryOptions.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}
              </select>
            </div>

            <ShippingProductPicker
              selectedProduct={selectedProduct} onProductChange={setSelectedProduct}
              customVid={customVid} onCustomVidChange={setCustomVid} hasCustomVidParam={Boolean(initialVid)}
            />

            <div>
              <label htmlFor="shipping-qty" className="block text-xs font-semibold text-slate-700 mb-1">Order Quantity</label>
              <input
                id="shipping-qty"
                type="number" min="1" max="100" value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:border-primary"
              />
            </div>

            <Button variant="primary" className="w-full" isLoading={loading} onClick={handleCalculate}>
              <Truck className="w-3.5 h-3.5" /> Recalculate Live Rates
            </Button>
          </Card>

          {selectedRate && (
            <ShippingProfitCalculator productCost={selectedProduct.cost * quantity} shippingFee={selectedRate.totalFee} carrierName={selectedRate.logisticName} />
          )}
        </div>

        <div className="lg:col-span-2 space-y-4">
          <ShippingSummaryStats rates={rates} countryCode={country} />
          {error && <ErrorState variant="banner" title="Freight API Warning" message={error} onRetry={handleCalculate} isRetrying={loading} />}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Truck className="w-4 h-4 text-primary-dark" /> Available Carriers {rates.length > 0 && `(${rates.length})`}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <ShippingFilterTabs currentFilter={filter} onFilterChange={setFilter} counts={filterCounts} />
              <select
                value={sortBy} onChange={(e) => setSortBy(e.target.value as 'cheapest' | 'fastest')}
                aria-label="Sort shipping options"
                className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-700 focus:outline-none focus:border-primary"
              >
                <option value="cheapest">Lowest Freight</option>
                <option value="fastest">Fastest ETA</option>
              </select>
            </div>
          </div>

          {filteredRates.length === 0 && !loading && (
            <div className="py-14 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
              <Truck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-600">No matching carriers found for this filter.</p>
              <button type="button" onClick={() => setFilter('all')} className="mt-2 text-xs text-primary-dark font-bold hover:underline">
                Reset filters to see all {rates.length} lines
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredRates.map((rate) => (
              <ShippingOptionCard key={rate.logisticName} rate={rate} isSelected={selectedRate?.logisticName === rate.logisticName} onSelect={() => setSelectedRate(rate)} />
            ))}
          </div>
        </div>
      </div>
    </PageContainer>
  );
};
