import { ShoppingBag } from "lucide-solid";
import { Button } from "./Button";
import { mergeProps, ParentComponent, type JSX } from "solid-js";
export interface EmptyStateProps {
  icon?: JSX.Element;
  title?: string;
  description?: string;
  actionText?: string;
  onAction?: () => void;
  className?: string;
}
export const EmptyState: ParentComponent<EmptyStateProps> = __props => {
  const __propsWithDefaults = mergeProps({
    title: 'No products found',
    description: 'Try searching with a different keyword, category, or filter.',
    className: ''
  } as const, __props);
  return <div class={`bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3 shadow-sm ${__propsWithDefaults.className}`}>
      <div class="flex justify-center text-slate-300">
        {__propsWithDefaults.icon || <ShoppingBag class="w-12 h-12 stroke-[1.5]" />}
      </div>
      <h3 class="text-base font-bold text-slate-800">{__propsWithDefaults.title}</h3>
      {__propsWithDefaults.description && <p class="text-xs text-slate-500 max-w-sm mx-auto">{__propsWithDefaults.description}</p>}
      {__propsWithDefaults.actionText && __propsWithDefaults.onAction && <div class="pt-2">
          <Button variant="outline" size="sm" onClick={__propsWithDefaults.onAction} className="font-semibold text-xs">
            {__propsWithDefaults.actionText}
          </Button>
        </div>}
    </div>;
};
