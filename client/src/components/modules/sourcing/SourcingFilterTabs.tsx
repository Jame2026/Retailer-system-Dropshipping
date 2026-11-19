import { Sparkles, Clock, Factory, CheckCircle2 } from "lucide-solid";
import { ParentComponent } from "solid-js";
export type SourcingFilterType = 'all' | 'pending' | 'sourcing' | 'sourced';
interface SourcingFilterTabsProps {
  currentFilter: SourcingFilterType;
  onFilterChange: (filter: SourcingFilterType) => void;
  counts: Record<SourcingFilterType, number>;
}
export const SourcingFilterTabs: ParentComponent<SourcingFilterTabsProps> = __props => {
  const tabs: Array<{
    id: SourcingFilterType;
    label: string;
    icon: ParentComponent<{
      class?: string;
    }>;
  }> = [{
    id: 'all',
    label: 'All Queries',
    icon: Sparkles
  }, {
    id: 'pending',
    label: 'Under Review',
    icon: Clock
  }, {
    id: 'sourcing',
    label: 'Negotiating',
    icon: Factory
  }, {
    id: 'sourced',
    label: 'Ready to Sell',
    icon: CheckCircle2
  }];
  return <div class="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
      {tabs.map(tab => {
      const Icon = tab.icon;
      const count = __props.counts[tab.id] || 0;
      const isActive = __props.currentFilter === tab.id;
      return <button onClick={() => __props.onFilterChange(tab.id)} class={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all ${isActive ? 'bg-teal-600 text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300 hover:bg-slate-50'}`}>
            <Icon class="w-3.5 h-3.5" />
            <span>{tab.label}</span>
            <span class={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
              {count}
            </span>
          </button>;
    })}
    </div>;
};
