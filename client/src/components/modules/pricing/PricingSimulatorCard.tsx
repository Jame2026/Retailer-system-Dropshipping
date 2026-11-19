import { Card } from "../../common/Card";
import { Input } from "../../common/Input";
import { formatCurrency } from "../../../utils/formatCurrency";
import { catalogService } from "../../../services/catalogService";
import { PricingFormulaResult } from "../../../types/catalog.types";
import { Calculator, TrendingUp, DollarSign, Percent, AlertCircle, CheckCircle2 } from "lucide-solid";
import { createSignal, createEffect, ParentComponent } from "solid-js";
interface PricingSimulatorCardProps {
  multiplier: number;
  buffer: number;
  charmPricing: boolean;
  minMarginPercent: number;
}
export const PricingSimulatorCard: ParentComponent<PricingSimulatorCardProps> = __props => {
  const [baseCost, setBaseCost] = createSignal<number>(12.0);
  const [shippingCost, setShippingCost] = createSignal<number>(4.2);
  const [result, setResult] = createSignal<PricingFormulaResult>({
    sellingPrice: 43.99,
    baseCost: 12.0,
    shippingCost: 4.2,
    multiplier: 2.5,
    buffer: 3.0,
    profitMarginUsd: 27.79,
    marginPercent: 63.2
  });
  createEffect(() => {
    catalogService.calculatePricePreview({
      baseCost: baseCost(),
      shippingCost: shippingCost(),
      multiplier: __props.multiplier,
      buffer: __props.buffer,
      charmPricing: __props.charmPricing
    }).then(setResult).catch(() => {
      const totalCost = baseCost() + shippingCost();
      let rawSellingPrice = totalCost * __props.multiplier + __props.buffer;
      if (__props.charmPricing) rawSellingPrice = Math.floor(rawSellingPrice) + 0.99;
      const sellingPrice = Math.round(rawSellingPrice * 100) / 100;
      const profitMarginUsd = Math.round((sellingPrice - totalCost) * 100) / 100;
      const marginPercent = sellingPrice > 0 ? Math.round(profitMarginUsd / sellingPrice * 10000) / 100 : 0;
      setResult({
        sellingPrice,
        baseCost: baseCost(),
        shippingCost: shippingCost(),
        multiplier: __props.multiplier,
        buffer: __props.buffer,
        profitMarginUsd,
        marginPercent
      });
    });
  });
  const isHealthyMargin = result().marginPercent >= __props.minMarginPercent;
  return <Card className="p-5 border-slate-200 space-y-5">
      <div class="flex items-center justify-between pb-3 border-b border-slate-100">
        <div class="flex items-center gap-2.5">
          <div class="p-2 rounded-xl bg-teal-50 text-teal-600 border border-teal-200 shadow-2xs">
            <Calculator class="w-4 h-4" />
          </div>
          <div>
            <h3 class="text-xs font-bold text-slate-900 uppercase tracking-wide">Live Price & Profit Simulator</h3>
            <p class="text-[11px] text-slate-500">Test how your rules calculate retail prices for any product</p>
          </div>
        </div>
        <span class="text-[10px] font-mono font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200">
          Formula: ({__props.multiplier}x) + ${__props.buffer.toFixed(2)}
        </span>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <Input label="Sample Product Cost ($)" type="number" step="0.1" min="0.1" value={baseCost()} onChange={e => setBaseCost(Math.max(0.01, Number(e.target.value) || 0))} />
        <Input label="Sample Shipping Fee ($)" type="number" step="0.1" min="0" value={shippingCost()} onChange={e => setShippingCost(Math.max(0, Number(e.target.value) || 0))} />
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div class="p-3.5 rounded-xl bg-teal-50/80 border border-teal-200">
          <div class="flex items-center justify-between text-teal-800 text-[11px] font-bold uppercase">
            <span>Customer Retail Price</span>
            <DollarSign class="w-3.5 h-3.5 text-teal-600" />
          </div>
          <div class="text-xl font-extrabold text-slate-900 mt-1 font-mono">
            {formatCurrency(result().sellingPrice)}
          </div>
          <p class="text-[10px] text-teal-700 mt-0.5">Price on your storefront</p>
        </div>

        <div class="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
          <div class="flex items-center justify-between text-emerald-800 text-[11px] font-bold uppercase">
            <span>Net Profit per Sale</span>
            <TrendingUp class="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div class="text-xl font-extrabold text-emerald-800 mt-1 font-mono">
            {formatCurrency(result().profitMarginUsd)}
          </div>
          <p class="text-[10px] text-emerald-700 mt-0.5">In your pocket after costs</p>
        </div>

        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div class="flex items-center justify-between text-slate-700 text-[11px] font-bold uppercase">
            <span>Profit Margin</span>
            <Percent class="w-3.5 h-3.5 text-slate-600" />
          </div>
          <div class="text-xl font-extrabold text-slate-900 mt-1 font-mono">
            {result().marginPercent.toFixed(1)}%
          </div>
          <p class="text-[10px] text-slate-500 mt-0.5">Margin percentage</p>
        </div>
      </div>

      {/* Safety Margin Alert */}
      <div class={`p-3 rounded-xl border flex items-center justify-between ${isHealthyMargin ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
        <div class="flex items-center gap-2">
          {isHealthyMargin ? <CheckCircle2 class="w-4 h-4 text-emerald-600 shrink-0" /> : <AlertCircle class="w-4 h-4 text-amber-600 shrink-0" />}
          <span class="text-xs font-semibold">
            {isHealthyMargin ? `Healthy Margin: Exceeds your ${__props.minMarginPercent}% target threshold.` : `Margin Warning: Below your ${__props.minMarginPercent}% target threshold. Consider increasing multiplier.`}
          </span>
        </div>
      </div>
    </Card>;
};
