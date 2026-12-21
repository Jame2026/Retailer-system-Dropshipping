import React, { InputHTMLAttributes, forwardRef, useId } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, className, id, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id || generatedId;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-ds-body font-medium text-body-strong">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          className={twMerge(
            clsx(
              'w-full min-h-[44px] bg-card border border-line rounded-input px-3.5 py-2.5 text-ds-body text-body-strong placeholder:text-muted transition-colors duration-150 ease-out hover:border-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:border-primary disabled:opacity-50 disabled:bg-surface disabled:cursor-not-allowed',
              error && 'border-sale focus-visible:ring-sale/25 focus-visible:border-sale',
              className
            )
          )}
          {...props}
        />
        {error && <p className="text-ds-caption text-sale font-medium">{error}</p>}
        {!error && helperText && <p className="text-ds-caption text-muted">{helperText}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
