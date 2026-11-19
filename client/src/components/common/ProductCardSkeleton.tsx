import { Skeleton } from "./Skeleton";
import { mergeProps, ParentComponent, Show } from "solid-js";
export interface ProductCardSkeletonProps {
  viewMode?: 'grid' | 'list';
  compact?: boolean;
}
export const ProductCardSkeleton: ParentComponent<ProductCardSkeletonProps> = __props => {
  const __propsWithDefaults = mergeProps({
    viewMode: 'grid',
    compact: false
  } as const, __props);
  const listView = <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col sm:flex-row items-center gap-5">
        <Skeleton className="w-full sm:w-44 h-44 rounded-xl shrink-0" />
        <div class="flex-1 min-w-0 w-full flex flex-col justify-between h-full py-1 space-y-3">
          <div class="space-y-2">
            <Skeleton className="h-3 w-20 rounded-md" />
            <Skeleton className="h-5 w-3/4 rounded-md" />
            <Skeleton className="h-3 w-28 rounded-md" />
          </div>
          <div class="flex items-center justify-between gap-4 pt-3 border-t border-slate-100">
            <Skeleton className="h-6 w-24 rounded-md" />
            <Skeleton className="h-9 w-32 rounded-xl" />
          </div>
        </div>
      </div>;
  return <Show when={__propsWithDefaults.viewMode !== 'list'} fallback={listView}><div class={`bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between ${__propsWithDefaults.compact ? 'p-3.5 space-y-3' : 'p-4 sm:p-5 space-y-3'}`}>
      <div class="space-y-2.5">
        <Skeleton className={`${__propsWithDefaults.compact ? 'h-44' : 'aspect-square'} w-full rounded-xl`} />
        <div class="space-y-2">
          <Skeleton className="h-3 w-16 rounded-md" />
          <Skeleton className="h-4 w-11/12 rounded-md" />
          <Skeleton className="h-4 w-2/3 rounded-md" />
        </div>
        <div class="flex items-center justify-between pt-1">
          <Skeleton className="h-5 w-20 rounded-md" />
          <Skeleton className="h-3.5 w-16 rounded-md" />
        </div>
      </div>
      <div class="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
        <Skeleton className="h-8 flex-1 rounded-xl" />
      </div>
    </div></Show>;
};
