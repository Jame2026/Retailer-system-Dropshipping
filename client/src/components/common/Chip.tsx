import React from 'react';
import { X } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface ChipProps {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  onRemove?: () => void;
  size?: 'sm' | 'md';
  className?: string;
}

export const Chip: React.FC<ChipProps> = ({
  label,
  active = false,
  disabled = false,
  onClick,
  onRemove,
  size = 'md',
  className,
}) => {
  const heightCls = size === 'sm' ? 'min-h-[36px] px-3 py-1' : 'min-h-[44px] px-3.5 py-2';
  const base =
    'inline-flex items-center gap-1.5 rounded-pill border text-ds-caption font-semibold whitespace-nowrap transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';
  const tone = active
    ? 'bg-primary border-primary text-white hover:bg-primary-dark active:bg-ink'
    : 'bg-card border-line text-body-strong hover:border-primary hover:bg-primary-tint hover:text-primary-dark active:bg-surface';

  if (onRemove) {
    return (
      <span className={twMerge(clsx(base, heightCls, tone, className))}>
        <span>{label}</span>
        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          aria-label={`Remove ${label}`}
          className="inline-flex items-center justify-center w-6 h-6 -mr-1 rounded-pill hover:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={twMerge(clsx(base, heightCls, tone, className))}
    >
      {label}
    </button>
  );
};
