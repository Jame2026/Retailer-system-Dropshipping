import React from 'react';
import { ORDER_STATUS_CONFIG } from '../../config/constants.js';
import { clsx } from 'clsx';

export interface BadgeProps {
  status?: string;
  label?: string;
  variant?: 'default' | 'success' | 'warning' | 'error' | 'info';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  status,
  label,
  variant,
  className,
}) => {
  if (status && ORDER_STATUS_CONFIG[status]) {
    const config = ORDER_STATUS_CONFIG[status];
    const isLive = ['PENDING_HOLD', 'PROCESSING', 'SUPPLIER_PROCESSING', 'DISPATCHED_TO_SUPPLIER'].includes(status);
    return (
      <span
        className={clsx(
          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors duration-150',
          config.bg,
          config.color,
          config.border,
          className
        )}
      >
        <span className={`w-1.5 h-1.5 rounded-full bg-current ${isLive ? 'animate-pulse' : ''}`}></span>
        {label || config.label}
      </span>
    );
  }

  const customVariants = {
    default: 'bg-slate-100 text-slate-700 border-slate-200',
    success: 'bg-success/10 text-success border-success/30',
    warning: 'bg-amber-500/10 text-amber-600 border-amber-500/30',
    error: 'bg-rose-500/10 text-rose-600 border-rose-500/30',
    info: 'bg-primary-tint text-primary-dark border-primary/25',
  };

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border',
        customVariants[variant || 'default'],
        className
      )}
    >
      {label || status}
    </span>
  );
};
