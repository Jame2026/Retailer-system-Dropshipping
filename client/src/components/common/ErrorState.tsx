import { AlertCircle, RotateCcw, AlertTriangle } from "lucide-solid";
import { Button } from "./Button";
import { mergeProps, ParentComponent } from "solid-js";
export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  isRetrying?: boolean;
  variant?: 'banner' | 'card';
  className?: string;
}
export const ErrorState: ParentComponent<ErrorStateProps> = __props => {
  const __propsWithDefaults = mergeProps({
    isRetrying: false,
    variant: 'banner',
    className: ''
  } as const, __props);
  if (__propsWithDefaults.variant === 'banner') {
    return <div class={`p-3.5 sm:p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-sm ${__propsWithDefaults.className}`} role="alert">
        <div class="flex items-center gap-2.5">
          <AlertCircle class="w-4 h-4 text-amber-600 shrink-0" />
          <div>
            {__propsWithDefaults.title && <span class="font-bold mr-1">{__propsWithDefaults.title}:</span>}
            <span>{__propsWithDefaults.message}</span>
          </div>
        </div>
        {__propsWithDefaults.onRetry && <Button size="sm" variant="outline" disabled={__propsWithDefaults.isRetrying} onClick={__propsWithDefaults.onRetry} className="self-end sm:self-auto border-amber-300 text-amber-800 hover:bg-amber-100 font-bold h-7 px-2.5 text-xs shrink-0">
            <RotateCcw class={`w-3 h-3 mr-1 ${__propsWithDefaults.isRetrying ? 'animate-spin' : ''}`} />
            {__propsWithDefaults.isRetrying ? 'Retrying...' : 'Retry'}
          </Button>}
      </div>;
  }
  return <div class={`bg-white rounded-2xl border border-red-200 p-12 text-center space-y-3 shadow-sm ${__propsWithDefaults.className}`} role="alert">
      <div class="flex justify-center text-red-400">
        <AlertTriangle class="w-12 h-12 stroke-[1.5]" />
      </div>
      <h3 class="text-base font-bold text-slate-800">{__propsWithDefaults.title || 'Unable to Load Products'}</h3>
      <p class="text-xs text-slate-500 max-w-sm mx-auto">{__propsWithDefaults.message}</p>
      {__propsWithDefaults.onRetry && <div class="pt-2">
          <Button variant="primary" size="sm" disabled={__propsWithDefaults.isRetrying} onClick={__propsWithDefaults.onRetry} className="bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs">
            <RotateCcw class={`w-3.5 h-3.5 mr-1.5 ${__propsWithDefaults.isRetrying ? 'animate-spin' : ''}`} />
            {__propsWithDefaults.isRetrying ? 'Retrying...' : 'Try Again'}
          </Button>
        </div>}
    </div>;
};
