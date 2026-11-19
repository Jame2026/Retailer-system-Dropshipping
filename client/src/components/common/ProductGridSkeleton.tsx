import { ProductCardSkeleton } from "./ProductCardSkeleton";
import { mergeProps, ParentComponent } from "solid-js";
export interface ProductGridSkeletonProps {
  count?: number;
  viewMode?: 'grid' | 'list';
  compact?: boolean;
  className?: string;
}
export const ProductGridSkeleton: ParentComponent<ProductGridSkeletonProps> = __props => {
  const __propsWithDefaults = mergeProps({
    count: 8,
    viewMode: 'grid',
    compact: false
  } as const, __props);
  const defaultGridClass = __propsWithDefaults.compact ? 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6';
  const containerClass = __propsWithDefaults.className || (__propsWithDefaults.viewMode === 'grid' ? defaultGridClass : 'flex flex-col gap-4');
  return <div class={containerClass}>
      {Array.from({
      length: __propsWithDefaults.count
    }).map((_, index) => <ProductCardSkeleton viewMode={__propsWithDefaults.viewMode} compact={__propsWithDefaults.compact} />)}
    </div>;
};
