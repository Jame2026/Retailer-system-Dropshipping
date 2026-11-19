import { Show, type ParentComponent } from 'solid-js';
import { DollarSign, Zap, Award, Layers } from 'lucide-solid';
import { ShippingOption } from '../../../services/shippingService';

interface ShippingSummaryStatsProps {
  rates: ShippingOption[];
  countryCode: string;
}

export const ShippingSummaryStats: ParentComponent<ShippingSummaryStatsProps> = (props) => {
  const lowestRate = () => props.rates[0];
  const fastestRate = () => props.rates.reduce((fastest, current) => {
    const currentDays = current.maxDays ?? 999;
    const fastestDays = fastest.maxDays ?? 999;
    return currentDays < fastestDays ? current : fastest;
  }, props.rates[0]);
  const recommendedRate = () => props.rates.find((rate) => (rate.maxDays ?? 20) <= 12) || lowestRate();

  return (
    <Show when={props.rates.length > 0}>
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <div class="bg-white border border-teal-100 rounded-2xl p-3.5 shadow-2xs">
          <div class="flex items-center gap-1.5 text-slate-500 mb-1"><DollarSign class="w-3.5 h-3.5 text-teal-600" /><span class="text-[11px] font-semibold">Lowest Freight</span></div>
          <p class="text-base font-extrabold text-teal-700 font-mono">${lowestRate().totalFee.toFixed(2)}</p>
          <span class="text-[10px] text-slate-400 truncate block mt-0.5" title={lowestRate().logisticName}>{lowestRate().logisticName} ({lowestRate().logisticAging}d)</span>
        </div>
        <div class="bg-white border border-blue-100 rounded-2xl p-3.5 shadow-2xs">
          <div class="flex items-center gap-1.5 text-slate-500 mb-1"><Zap class="w-3.5 h-3.5 text-blue-600" /><span class="text-[11px] font-semibold">Fastest Delivery</span></div>
          <p class="text-base font-extrabold text-blue-700 font-mono">{fastestRate().logisticAging} Days</p>
          <span class="text-[10px] text-slate-400 truncate block mt-0.5" title={fastestRate().logisticName}>{fastestRate().logisticName} (${fastestRate().totalFee.toFixed(2)})</span>
        </div>
        <div class="bg-white border border-amber-100 rounded-2xl p-3.5 shadow-2xs">
          <div class="flex items-center gap-1.5 text-slate-500 mb-1"><Award class="w-3.5 h-3.5 text-amber-600" /><span class="text-[11px] font-semibold">Recommended</span></div>
          <p class="text-base font-extrabold text-slate-900 font-mono">${recommendedRate().totalFee.toFixed(2)}</p>
          <span class="text-[10px] text-slate-500 truncate block mt-0.5" title={recommendedRate().logisticName}>{recommendedRate().logisticName} ({recommendedRate().logisticAging}d)</span>
        </div>
        <div class="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-2xs">
          <div class="flex items-center gap-1.5 text-slate-500 mb-1"><Layers class="w-3.5 h-3.5 text-slate-600" /><span class="text-[11px] font-semibold">Available Lines</span></div>
          <p class="text-base font-extrabold text-slate-800 font-mono">{props.rates.length} Carriers</p>
          <span class="text-[10px] text-slate-400 block mt-0.5">To {props.countryCode} destination</span>
        </div>
      </div>
    </Show>
  );
};
