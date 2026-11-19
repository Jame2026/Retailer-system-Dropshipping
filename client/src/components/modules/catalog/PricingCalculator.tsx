import { Card } from "../../common/Card";
import { Input } from "../../common/Input";
import { formatCurrency } from "../../../utils/formatCurrency";
import { catalogService } from "../../../services/catalogService";
import { PricingFormulaResult } from "../../../types/catalog.types";
import { Calculator, TrendingUp, DollarSign, Percent } from "lucide-solid";
import { mergeProps, createSignal, createEffect, ParentComponent } from "solid-js";
export interface PricingCalculatorProps {
  initialBaseCost?: number;
  initialShippingCost?: number;
  initialMultiplier?: number;
  initialBuffer?: number;
}
export const PricingCalculator: ParentComponent<PricingCalculatorProps> = __props => {
  const __propsWithDefaults = mergeProps({
    initialBaseCost: 15.0,
    initialShippingCost: 4.5,
    initialMultiplier: 2.5,
    initialBuffer: 3.0
  } as const, __props);
  const [baseCost, setBaseCost] = createSignal<number>(__propsWithDefaults.initialBaseCost);
  const [shippingCost, setShippingCost] = createSignal<number>(__propsWithDefaults.initialShippingCost);
  const [multiplier, setMultiplier] = createSignal<number>(__propsWithDefaults.initialMultiplier);
  const [buffer, setBuffer] = createSignal<number>(__propsWithDefaults.initialBuffer);
  const [result, setResult] = createSignal<PricingFormulaResult>({
    sellingPrice: (__propsWithDefaults.initialBaseCost + __propsWithDefaults.initialShippingCost) * __propsWithDefaults.initialMultiplier + __propsWithDefaults.initialBuffer,
    baseCost: __propsWithDefaults.initialBaseCost,
    shippingCost: __propsWithDefaults.initialShippingCost,
    multiplier: __propsWithDefaults.initialMultiplier,
    buffer: __propsWithDefaults.initialBuffer,
    profitMarginUsd: (__propsWithDefaults.initialBaseCost + __propsWithDefaults.initialShippingCost) * __propsWithDefaults.initialMultiplier + __propsWithDefaults.initialBuffer - (__propsWithDefaults.initialBaseCost + __propsWithDefaults.initialShippingCost),
    marginPercent: 55.5
  });
  createEffect(() => {
    const calc = async () => {
      try {
        const data = await catalogService.calculatePricePreview({
          baseCost: baseCost(),
          shippingCost: shippingCost(),
          multiplier: multiplier(),
          buffer: buffer()
        });
        setResult(data);
      } catch {
        const totalCost = baseCost() + shippingCost();
        const sellingPrice = Math.round((totalCost * multiplier() + buffer()) * 100) / 100;
        const profitMarginUsd = Math.round((sellingPrice - totalCost) * 100) / 100;
        const marginPercent = sellingPrice > 0 ? Math.round(profitMarginUsd / sellingPrice * 10000) / 100 : 0;
        setResult({
          sellingPrice,
          baseCost: baseCost(),
          shippingCost: shippingCost(),
          multiplier: multiplier(),
          buffer: buffer(),
          profitMarginUsd,
          marginPercent
        });
      }
    };
    calc();
  });
  return <Card className="p-6 border-slate-200 space-y-6">
      <div class="flex items-center justify-between pb-3 border-b border-slate-100">
        <div class="flex items-center gap-2.5">
          <div class="p-2 rounded-xl bg-teal-50 text-teal-600 border border-teal-200">
            <Calculator class="w-5 h-5" />
          </div>
          <div>
            <h3 class="text-base font-bold text-slate-900">Price Calculator</h3>
            <p class="text-xs text-slate-500">
              Preview your retail price and profit per item
            </p>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Input label="Product Cost ($)" type="number" step="0.01" value={baseCost()} onChange={e => setBaseCost(Number(e.target.value))} />
        <Input label="Shipping Cost ($)" type="number" step="0.01" value={shippingCost()} onChange={e => setShippingCost(Number(e.target.value))} />
        <Input label="Multiplier" type="number" step="0.1" value={multiplier()} onChange={e => setMultiplier(Number(e.target.value))} />
        <Input label="Extra Shipping ($)" type="number" step="0.5" value={buffer()} onChange={e => setBuffer(Number(e.target.value))} />
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
        <div class="p-4 rounded-2xl bg-teal-50 border border-teal-200">
          <div class="flex items-center justify-between text-teal-800 text-xs font-bold uppercase">
            <span>Selling Price</span>
            <DollarSign class="w-4 h-4 text-teal-600" />
          </div>
          <div class="text-2xl font-black text-slate-900 mt-1 font-mono">
            {formatCurrency(result().sellingPrice)}
          </div>
          <p class="text-[11px] text-teal-700 mt-1">Customer retail price</p>
        </div>

        <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200">
          <div class="flex items-center justify-between text-slate-600 text-xs font-bold uppercase">
            <span>Profit per Sale</span>
            <TrendingUp class="w-4 h-4 text-emerald-600" />
          </div>
          <div class="text-2xl font-black text-emerald-700 mt-1 font-mono">
            {formatCurrency(result().profitMarginUsd)}
          </div>
          <p class="text-[11px] text-slate-500 mt-1">Net profit in your pocket</p>
        </div>

        <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200">
          <div class="flex items-center justify-between text-slate-600 text-xs font-bold uppercase">
            <span>Profit Margin</span>
            <Percent class="w-4 h-4 text-indigo-600" />
          </div>
          <div class="text-2xl font-black text-indigo-700 mt-1 font-mono">
            {result().marginPercent.toFixed(1)}%
          </div>
          <p class="text-[11px] text-slate-500 mt-1">Margin percentage</p>
        </div>
      </div>
    </Card>;
};
