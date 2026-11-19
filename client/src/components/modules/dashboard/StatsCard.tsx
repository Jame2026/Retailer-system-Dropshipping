import { Card } from "../../common/Card";
import { AnimatedCounter } from "../../common/AnimatedCounter";
import { mergeProps, ParentComponent, type JSX } from "solid-js";
export interface StatsCardProps {
  title: string;
  value?: string | number;
  numericValue?: number;
  prefix?: string;
  decimals?: number;
  change?: string;
  isPositive?: boolean;
  icon: JSX.Element;
  subtitle?: string;
}
export const StatsCard: ParentComponent<StatsCardProps> = __props => {
  const __propsWithDefaults = mergeProps({
    prefix: '',
    decimals: 0
  } as const, __props);
  return <Card hoverEffect className="relative overflow-hidden group border-slate-200/80 hover:border-teal-400 hover:shadow-md transition-all">
      <div class="flex items-start justify-between">
        <div>
          <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">{__propsWithDefaults.title}</p>
          <h3 class="text-2xl font-black text-slate-900 mt-1 tracking-tight font-mono">
            {__propsWithDefaults.numericValue !== undefined ? <AnimatedCounter value={__propsWithDefaults.numericValue} prefix={__propsWithDefaults.prefix} decimals={__propsWithDefaults.decimals} /> : __propsWithDefaults.value}
          </h3>
          {__propsWithDefaults.subtitle && <p class="text-xs text-slate-400 mt-1 font-medium">{__propsWithDefaults.subtitle}</p>}
        </div>
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-teal-600 group-hover:scale-110 group-hover:bg-teal-50 group-hover:text-teal-700 transition-all duration-200 shadow-xs">
          {__propsWithDefaults.icon}
        </div>
      </div>

      {__propsWithDefaults.change && <div class="mt-3.5 flex items-center gap-1.5 text-xs font-semibold">
          <span class={`px-2 py-0.5 rounded-md text-[10px] font-bold ${__propsWithDefaults.isPositive ? 'bg-teal-50 text-teal-700 border border-teal-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
            {__propsWithDefaults.isPositive ? '↑' : '↓'} {__propsWithDefaults.change}
          </span>
          <span class="text-slate-400 text-[11px] font-normal">live update</span>
        </div>}
    </Card>;
};
