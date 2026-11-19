import { clsx } from 'clsx';
import type { ParentComponent } from 'solid-js';
import { ORDER_STATUS_CONFIG } from '../../config/constants';

export interface BadgeProps {
  status?: string;
  label?: string;
  variant?: 'default' | 'success' | 'warning' | 'error' | 'info';
  className?: string;
}

const customVariants = {
  default: 'bg-slate-100 text-slate-700 border-slate-200',
  success: 'bg-teal-500/10 text-teal-600 border-teal-500/30',
  warning: 'bg-amber-500/10 text-amber-600 border-amber-500/30',
  error: 'bg-rose-500/10 text-rose-600 border-rose-500/30',
  info: 'bg-blue-500/10 text-blue-600 border-blue-500/30',
};

export const Badge: ParentComponent<BadgeProps> = (props) => {
  const config = () => props.status ? ORDER_STATUS_CONFIG[props.status] : undefined;

  return (
    <span class={clsx(
      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border transition-all duration-150 shadow-sm',
      config() ? 'font-semibold' : 'font-medium',
      config() ? [config()!.bg, config()!.color, config()!.border] : customVariants[props.variant || 'default'],
      props.className
    )}>
      {config() && <span class="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />}
      {props.label || config()?.label || props.status}
    </span>
  );
};
