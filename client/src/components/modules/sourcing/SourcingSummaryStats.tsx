import { Sparkles, Clock, CheckCircle2, Factory } from "lucide-solid";
import { ParentComponent } from "solid-js";
interface SourcingSummaryStatsProps {
  requests: any[];
}
export const SourcingSummaryStats: ParentComponent<SourcingSummaryStatsProps> = __props => {
  const pendingCount = __props.requests.filter(r => !r.status || r.status === 'PENDING').length;
  const sourcingCount = __props.requests.filter(r => r.status === 'SOURCING').length;
  const sourcedCount = __props.requests.filter(r => r.status === 'SOURCED' || r.status === 'SUCCESS').length;
  return <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
      <div class="bg-white border border-teal-100 rounded-2xl p-3.5 shadow-2xs">
        <div class="flex items-center gap-1.5 text-slate-500 mb-1">
          <Sparkles class="w-3.5 h-3.5 text-teal-600" />
          <span class="text-[11px] font-semibold">Total Queries</span>
        </div>
        <p class="text-base font-extrabold text-teal-800 font-mono">{__props.requests.length}</p>
        <span class="text-[10px] text-slate-400 block mt-0.5">Submitted products</span>
      </div>

      <div class="bg-white border border-amber-100 rounded-2xl p-3.5 shadow-2xs">
        <div class="flex items-center gap-1.5 text-slate-500 mb-1">
          <Clock class="w-3.5 h-3.5 text-amber-600" />
          <span class="text-[11px] font-semibold">Pending Review</span>
        </div>
        <p class="text-base font-extrabold text-amber-700 font-mono">{pendingCount}</p>
        <span class="text-[10px] text-slate-400 block mt-0.5">Awaiting agent quote</span>
      </div>

      <div class="bg-white border border-blue-100 rounded-2xl p-3.5 shadow-2xs">
        <div class="flex items-center gap-1.5 text-slate-500 mb-1">
          <Factory class="w-3.5 h-3.5 text-blue-600" />
          <span class="text-[11px] font-semibold">In Negotiation</span>
        </div>
        <p class="text-base font-extrabold text-blue-700 font-mono">{sourcingCount}</p>
        <span class="text-[10px] text-slate-400 block mt-0.5">Contacting factories</span>
      </div>

      <div class="bg-white border border-emerald-100 rounded-2xl p-3.5 shadow-2xs">
        <div class="flex items-center gap-1.5 text-slate-500 mb-1">
          <CheckCircle2 class="w-3.5 h-3.5 text-emerald-600" />
          <span class="text-[11px] font-semibold">Ready to Sell</span>
        </div>
        <p class="text-base font-extrabold text-emerald-700 font-mono">{sourcedCount}</p>
        <span class="text-[10px] text-slate-400 block mt-0.5">Sourced with quotes</span>
      </div>
    </div>;
};
