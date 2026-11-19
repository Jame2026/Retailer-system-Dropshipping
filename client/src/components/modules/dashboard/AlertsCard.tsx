import { mergeProps, ParentComponent } from "solid-js";
export interface AlertsCardProps {
  countText?: string;
  isActiveFilter?: boolean;
  onToggleFilter?: () => void;
}
export const AlertsCard: ParentComponent<AlertsCardProps> = __props => {
  const __propsWithDefaults = mergeProps({
    countText: '2 Alerts',
    isActiveFilter: false
  } as const, __props);
  return <div onClick={__propsWithDefaults.onToggleFilter} class={`bg-white border rounded-3xl p-5 shadow-xs transition-all ${__propsWithDefaults.onToggleFilter ? 'cursor-pointer hover:border-emerald-400 hover:shadow-sm' : ''} ${__propsWithDefaults.isActiveFilter ? 'border-emerald-500 bg-emerald-50/20 ring-2 ring-emerald-500/20' : 'border-[#E5E7EB]'}`} title={__propsWithDefaults.onToggleFilter ? 'Click to toggle filtering issue orders' : undefined}>
      <div class="flex items-center justify-between mb-3">
        <h3 class="text-sm font-bold text-[#111827]">Alerts</h3>
        {__propsWithDefaults.isActiveFilter && <span class="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
            Active Filter
          </span>}
      </div>
      <div class="flex items-center gap-3.5">
        <div class="w-9 h-9 rounded-full bg-[#D1EADC] text-[#064E3B] font-black text-base flex items-center justify-center shadow-xs shrink-0">
          !
        </div>
        <div>
          <span class="text-base font-bold text-[#111827]">{__propsWithDefaults.countText}</span>
          <p class="text-[11px] text-[#6B7280]">
            {__propsWithDefaults.isActiveFilter ? 'Showing orders needing review' : 'Click to filter issues'}
          </p>
        </div>
      </div>
    </div>;
};
