import { Clock, ShieldCheck, Check, Plane, Truck, Mail } from "lucide-solid";
import { ShippingOption } from "../../../services/shippingService";
import { ParentComponent } from "solid-js";
interface ShippingOptionCardProps {
  rate: ShippingOption;
  isSelected: boolean;
  onSelect: () => void;
}
export const ShippingOptionCard: ParentComponent<ShippingOptionCardProps> = __props => {
  const getCategoryIcon = () => {
    if (__props.rate.carrierCategory === 'express') return <Plane class="w-3.5 h-3.5 text-blue-600" />;
    if (__props.rate.carrierCategory === 'postal') return <Mail class="w-3.5 h-3.5 text-amber-600" />;
    return <Truck class="w-3.5 h-3.5 text-teal-600" />;
  };
  const getTagBadge = () => {
    if (__props.rate.isBestValue) {
      return <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-teal-100 text-teal-800 border border-teal-200">🏆 Best Value</span>;
    }
    if (__props.rate.isFastest) {
      return <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 border border-blue-200">⚡ Fastest</span>;
    }
    if (__props.rate.carrierTag) {
      return <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">{__props.rate.carrierTag}</span>;
    }
    return null;
  };
  return <div onClick={__props.onSelect} class={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${__props.isSelected ? 'border-teal-500 bg-teal-50/20 ring-2 ring-teal-500/20 shadow-sm' : 'border-slate-200 bg-white hover:border-teal-300 hover:shadow-xs'}`}>
      <div>
        <div class="flex items-start justify-between gap-2 mb-2">
          <div class="flex items-center gap-1.5 min-w-0">
            {getCategoryIcon()}
            <span class="font-bold text-xs text-slate-900 truncate" title={__props.rate.logisticName}>
              {__props.rate.logisticName}
            </span>
          </div>
          <div class="shrink-0">{getTagBadge()}</div>
        </div>

        <div class="space-y-1.5 mb-3 text-xs text-slate-600">
          <div class="flex items-center gap-1.5">
            <Clock class="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>Delivery: <strong class="text-slate-900 font-bold">{__props.rate.logisticAging} days</strong></span>
          </div>
          <div class="flex items-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck class="w-3.5 h-3.5 text-teal-600 shrink-0" />
            <span>Door-to-door tracking included</span>
          </div>
        </div>
      </div>

      <div class="pt-2 border-t border-slate-100 flex items-center justify-between">
        <div>
          <span class="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">Supplier Freight</span>
          <span class="text-sm font-extrabold text-teal-700 font-mono">${__props.rate.totalFee.toFixed(2)} USD</span>
        </div>
        <div class={`w-6 h-6 rounded-full flex items-center justify-center text-xs transition-colors ${__props.isSelected ? 'bg-teal-600 text-white' : 'border border-slate-300 text-transparent hover:border-teal-500'}`}>
          <Check class="w-3.5 h-3.5" />
        </div>
      </div>
    </div>;
};
