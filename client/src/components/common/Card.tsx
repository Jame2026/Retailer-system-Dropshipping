import { mergeProps, splitProps, type JSX, type ParentComponent } from 'solid-js';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
export interface CardProps extends JSX.HTMLAttributes<HTMLDivElement> {
  hoverEffect?: boolean;
  className?: string;
}
export const Card: ParentComponent<CardProps> = props => {
  const merged = mergeProps({
    hoverEffect: false
  } as const, props);
  const [local, rest] = splitProps(merged, ['children', 'className', 'hoverEffect']);
  return <div class={twMerge(clsx('bg-white border border-slate-200 rounded-2xl p-6 shadow-sm text-slate-900', local.hoverEffect && 'transition-all duration-200 hover:border-slate-300 hover:shadow-md hover:-translate-y-0.5', local.className))} {...rest}>
      {local.children}
    </div>;
};
