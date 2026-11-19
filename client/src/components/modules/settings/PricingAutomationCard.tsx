import { Card } from "../../common/Card";
import { Input } from "../../common/Input";
import { Button } from "../../common/Button";
import { Sliders, Clock, ShieldCheck, Zap, RefreshCw } from "lucide-solid";
import { PricingRulesDTO } from "../../../types/catalog.types";
import { mergeProps, ParentComponent } from "solid-js";
export interface PricingAutomationCardProps {
  rules: PricingRulesDTO;
  onChangeRules: (updated: PricingRulesDTO) => void;
  onApplyToAll: () => void;
  applyingToAll: boolean;
  totalProducts?: number;
}
export const PricingAutomationCard: ParentComponent<PricingAutomationCardProps> = __props => {
  const __propsWithDefaults = mergeProps({
    totalProducts: 0
  } as const, __props);
  return <Card className="space-y-4">
      <div class="flex items-center justify-between pb-2 border-b border-slate-100">
        <div class="flex items-center gap-2">
          <Sliders class="w-4 h-4 text-teal-600" />
          <h3 class="text-sm font-bold text-slate-900">Pricing Formula & Order Automation</h3>
        </div>
        <span class="text-[10px] font-mono font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
          Dynamic Config
        </span>
      </div>

      <div class="p-3 rounded-xl bg-teal-50/60 border border-teal-200 text-xs space-y-1">
        <div class="flex items-center justify-between font-bold text-teal-900">
          <span class="flex items-center gap-1.5">
            <Zap class="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
            Active Retail Formula
          </span>
          <span class="font-mono text-[11px] bg-white px-2 py-0.5 rounded border border-teal-200 text-teal-800">
            (Cost + Ship) × {__propsWithDefaults.rules.globalMultiplier}x + ${__propsWithDefaults.rules.shippingBuffer}
            {__propsWithDefaults.rules.charmPricingEnabled ? ` → .${Math.round((__propsWithDefaults.rules.charmCents ?? 0.99) * 100)}` : ''}
          </span>
        </div>
        <p class="text-[11px] text-teal-700">
          This formula dynamically prices wholesale products across your storefront and catalog.
        </p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input label="Default Multiplier (e.g. 2.5x)" type="number" step="0.1" min="1.0" value={__propsWithDefaults.rules.globalMultiplier} onChange={e => __propsWithDefaults.onChangeRules({
        ...__propsWithDefaults.rules,
        globalMultiplier: Number(e.target.value) || 1.0
      })} helperText="Markup over wholesale cost" />

        <Input label="Shipping Cushion Buffer ($ USD)" type="number" step="0.5" min="0" value={__propsWithDefaults.rules.shippingBuffer} onChange={e => __propsWithDefaults.onChangeRules({
        ...__propsWithDefaults.rules,
        shippingBuffer: Number(e.target.value) || 0
      })} helperText="Freight safety cushion" />

        <Input label="Minimum Margin Alert (%)" type="number" step="1" min="10" max="90" value={__propsWithDefaults.rules.minMarginPercent} onChange={e => __propsWithDefaults.onChangeRules({
        ...__propsWithDefaults.rules,
        minMarginPercent: Number(e.target.value) || 10
      })} helperText="Safety alert threshold" />

        <Input label="Order Hold Buffer (Minutes)" type="number" step="5" min="0" max="1440" value={__propsWithDefaults.rules.holdDurationMinutes ?? 30} onChange={e => __propsWithDefaults.onChangeRules({
        ...__propsWithDefaults.rules,
        holdDurationMinutes: Number(e.target.value) || 0
      })} helperText="Cancellation grace window" />
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <Input label="Max Auto-Dispatch Ceiling ($ USD)" type="number" step="25" min="20" value={__propsWithDefaults.rules.maxAutoFulfillAmount ?? 300} onChange={e => __propsWithDefaults.onChangeRules({
        ...__propsWithDefaults.rules,
        maxAutoFulfillAmount: Number(e.target.value) || 50
      })} helperText="Orders above this require review" />

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">
            Psychological Charm Ending
          </label>
          <select value={__propsWithDefaults.rules.charmPricingEnabled ? String(__propsWithDefaults.rules.charmCents ?? 0.99) : 'off'} onChange={e => {
          const val = e.target.value;
          if (val === 'off') {
            __propsWithDefaults.onChangeRules({
              ...__propsWithDefaults.rules,
              charmPricingEnabled: false
            });
          } else {
            __propsWithDefaults.onChangeRules({
              ...__propsWithDefaults.rules,
              charmPricingEnabled: true,
              charmCents: Number(val)
            });
          }
        }} class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-teal-500">
            <option value="0.99">End in .99 (e.g. $29.99 - Most Common)</option>
            <option value="0.95">End in .95 (e.g. $29.95 - Retail Standard)</option>
            <option value="0.00">End in .00 (e.g. $30.00 - Flat Integer)</option>
            <option value="off">Disabled (Exact Calculated Cents)</option>
          </select>
          <p class="text-[11px] text-slate-400 mt-1">Converts prices for maximum retail trust.</p>
        </div>
      </div>

      <div class="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <label class="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={__propsWithDefaults.rules.autoDispatchEnabled ?? true} onChange={e => __propsWithDefaults.onChangeRules({
          ...__propsWithDefaults.rules,
          autoDispatchEnabled: e.target.checked
        })} class="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 bg-white border-slate-300" />
          <div>
            <span class="text-xs font-bold text-slate-800">Auto-Dispatch Verified Orders</span>
            <p class="text-[10px] text-slate-400">Routes to CJ Dropshipping after hold expires</p>
          </div>
        </label>

        <Button type="button" variant="outline" size="sm" onClick={__propsWithDefaults.onApplyToAll} isLoading={__propsWithDefaults.applyingToAll} className="text-xs font-semibold">
          <RefreshCw class="w-3.5 h-3.5 mr-1" />
          Apply to All {__propsWithDefaults.totalProducts ? `(${__propsWithDefaults.totalProducts})` : ''} Products
        </Button>
      </div>
    </Card>;
};
