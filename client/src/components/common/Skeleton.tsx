import { mergeProps, splitProps, ParentComponent, type JSX } from "solid-js";
export interface SkeletonProps extends JSX.HTMLAttributes<HTMLDivElement> {
  className?: string;
  variant?: 'rectangular' | 'circular' | 'rounded';
}
export const Skeleton: ParentComponent<SkeletonProps> = __props => {
  const __propsWithDefaults = mergeProps({
    className: '',
    variant: 'rounded'
  } as const, __props);
  const [__local, __rest] = splitProps(__propsWithDefaults, ["className", "variant"]);
  const variantStyles = {
    rectangular: 'rounded-none',
    circular: 'rounded-full',
    rounded: 'rounded-xl'
  };
  return <div class={`animate-shimmer border border-slate-200/50 ${variantStyles[__local.variant]} ${__local.className}`} aria-hidden="true" {...__rest} />;
};
