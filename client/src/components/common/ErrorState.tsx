import React from 'react';
import { AlertCircle, RotateCcw, AlertTriangle } from 'lucide-react';
import { Button } from './Button.js';

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  isRetrying?: boolean;
  variant?: 'banner' | 'card';
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title,
  message,
  onRetry,
  isRetrying = false,
  variant = 'banner',
  className = '',
}) => {
  if (variant === 'banner') {
    return (
      <div
        className={`p-3.5 sm:p-4 rounded-card bg-amber-50 border border-amber-200 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-ds-caption shadow-card ${className}`}
        role="alert"
      >
        <div className="flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
          <div>
            {title && <span className="font-bold mr-1">{title}:</span>}
            <span>{message}</span>
          </div>
        </div>
        {onRetry && (
          <Button
            size="sm"
            variant="secondary"
            disabled={isRetrying}
            isLoading={isRetrying}
            onClick={onRetry}
            className="self-end sm:self-auto border-amber-300 text-amber-900 hover:bg-amber-100 shrink-0"
          >
            {!isRetrying && <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />}
            {isRetrying ? 'Retrying...' : 'Retry'}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`bg-card rounded-card border border-sale/30 p-8 sm:p-10 text-center space-y-3 shadow-card ${className}`}
      role="alert"
    >
      <div className="flex justify-center text-sale">
        <AlertTriangle className="w-10 h-10 stroke-[1.5]" aria-hidden="true" />
      </div>
      <h3 className="text-ds-subhead font-bold text-ink">{title || 'Unable to load'}</h3>
      <p className="text-ds-body text-muted max-w-sm mx-auto">{message}</p>
      {onRetry && (
        <div className="pt-1">
          <Button
            variant="primary"
            size="md"
            disabled={isRetrying}
            isLoading={isRetrying}
            onClick={onRetry}
          >
            {!isRetrying && <RotateCcw className="w-4 h-4" aria-hidden="true" />}
            {isRetrying ? 'Retrying...' : 'Try Again'}
          </Button>
        </div>
      )}
    </div>
  );
};
