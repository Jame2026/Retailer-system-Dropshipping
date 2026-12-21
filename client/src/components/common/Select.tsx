import React, { SelectHTMLAttributes, forwardRef, useId } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface SelectOption {
  value: string | number;
  label: string;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: SelectOption[];
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, options, className, id, ...props }, ref) => {
    const generatedId = useId();
    const selectId = id || generatedId;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={selectId} className="block text-ds-body font-medium text-body-strong">
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          aria-invalid={Boolean(error)}
          className={twMerge(
            clsx(
              'w-full min-h-[44px] bg-card border border-line rounded-input px-3.5 py-2.5 text-ds-body text-body-strong transition-colors duration-150 ease-out hover:border-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:border-primary disabled:opacity-50 disabled:bg-surface disabled:cursor-not-allowed',
              error && 'border-sale focus-visible:ring-sale/25 focus-visible:border-sale',
              className
            )
          )}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-white text-body-strong">
              {opt.label}
            </option>
          ))}
        </select>
        {error && <p className="text-ds-caption text-sale font-medium">{error}</p>}
      </div>
    );
  }
);

Select.displayName = 'Select';
