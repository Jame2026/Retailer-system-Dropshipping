import { mergeProps, splitProps, type JSX, type ParentComponent } from 'solid-js';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
export interface ButtonProps extends JSX.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  className?: string;
}
const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'bg-teal-600 hover:bg-teal-500 text-white font-semibold shadow-md shadow-teal-600/20 focus:ring-teal-500 focus:ring-offset-white',
  secondary: 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 focus:ring-slate-400',
  danger: 'bg-rose-600 hover:bg-rose-500 text-white shadow-md shadow-rose-600/20 focus:ring-rose-500',
  ghost: 'bg-transparent hover:bg-slate-100 text-slate-600 hover:text-slate-900 focus:ring-slate-300',
  outline: 'bg-white border border-slate-300 hover:border-teal-500 hover:bg-teal-50/50 text-slate-800 shadow-sm'
};
const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'px-3 py-1.5 text-xs gap-1.5',
  md: 'px-4 py-2 text-sm gap-2',
  lg: 'px-6 py-3 text-base gap-2.5'
};
export const Button: ParentComponent<ButtonProps> = props => {
  const merged = mergeProps({
    variant: 'primary',
    size: 'md',
    isLoading: false
  } as const, props);
  const [local, rest] = splitProps(merged, ['children', 'className', 'variant', 'size', 'isLoading', 'disabled']);
  return <button class={twMerge(clsx('inline-flex items-center justify-center font-medium rounded-xl transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]', variants[local.variant], sizes[local.size], local.className))} disabled={local.disabled || local.isLoading} {...rest}>
      {local.isLoading && <svg class="animate-spin -ml-1 mr-2 h-4 w-4 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>}
      {local.children}
    </button>;
};
