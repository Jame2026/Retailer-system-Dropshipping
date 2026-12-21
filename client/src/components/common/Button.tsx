import React, { ButtonHTMLAttributes } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

const BASE_STYLES =
  'inline-flex items-center justify-center font-semibold rounded-input transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:opacity-50 disabled:cursor-not-allowed';

const VARIANTS: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'bg-primary hover:bg-primary-dark active:bg-ink text-white shadow-card',
  secondary: 'bg-card border border-line hover:border-primary hover:bg-primary-tint active:bg-surface text-body-strong shadow-card',
  quiet: 'bg-transparent hover:bg-surface active:bg-line/70 text-ink hover:text-primary-dark font-medium',
  danger: 'bg-sale hover:bg-red-700 active:bg-red-800 text-white shadow-card focus-visible:ring-sale/40',
  ghost: 'bg-transparent hover:bg-surface active:bg-line/70 text-muted hover:text-body-strong font-medium',
  outline: 'bg-card border border-line hover:border-primary hover:bg-primary-tint active:bg-surface text-body-strong',
};

const SIZES: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'min-h-[36px] px-3 py-1.5 text-ds-caption gap-1.5',
  md: 'min-h-[44px] px-4 py-2 text-ds-body gap-2',
  lg: 'min-h-[48px] px-6 py-2.5 text-ds-subhead gap-2',
};

export const Button: React.FC<ButtonProps> = ({
  children,
  className,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled,
  ...props
}) => (
  <button
    className={twMerge(clsx(BASE_STYLES, VARIANTS[variant], SIZES[size], className))}
    disabled={disabled || isLoading}
    {...props}
  >
    {isLoading && (
      <svg
        className="animate-spin -ml-0.5 h-4 w-4 text-current"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
        />
      </svg>
    )}
    {children}
  </button>
);
