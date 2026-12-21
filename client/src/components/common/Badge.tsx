import React from 'react';
import { ORDER_STATUS_CONFIG } from '../../config/constants.js';
import { clsx } from 'clsx';

export interface BadgeProps {
  status?: string;
  label?: string;
  variant?: 'default' | 'primary' | 'sale' | 'success' | 'warning' | 'error' | 'info';
  className?: string;
}

const CUSTOM_VARIANTS: Record<NonNullable<BadgeProps['variant']>, string> = {
  default: 'bg-surface text-body-strong border-line',
  primary: 'bg-primary text-white border-primary',
  sale: 'bg-sale text-white border-sale',
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  error: 'bg-rose-50 text-rose-800 border-rose-200',
  info: 'bg-primary-tint text-primary-dark border-primary/25',
};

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
          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-ds-caption font-semibold border transition-colors duration-150',
          config.bg,
          config.color,
          config.border,
          className
        )}
      >
        <span className={`w-1.5 h-1.5 rounded-full bg-current ${isLive ? 'animate-pulse' : ''}`} />
        {label || config.label}
      </span>
    );
  }

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill text-ds-caption font-semibold border',
        CUSTOM_VARIANTS[variant || 'default'],
        className
      )}
    >
      {label || status}
    </span>
  );
};
