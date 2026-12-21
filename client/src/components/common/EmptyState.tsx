import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { Button } from './Button.js';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title?: string;
  description?: string;
  actionText?: string;
  onAction?: () => void;
  children?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title = 'No products found',
  description = 'Try searching with a different keyword, category, or filter.',
  actionText,
  onAction,
  children,
  className = '',
}) => (
  <div className={`bg-card rounded-card border border-line p-8 sm:p-10 text-center space-y-3 shadow-card ${className}`}>
    <div className="flex justify-center text-muted">
      {icon || <ShoppingBag className="w-10 h-10 stroke-[1.5]" aria-hidden="true" />}
    </div>
    <h3 className="text-ds-subhead font-bold text-ink">{title}</h3>
    {description && <p className="text-ds-body text-muted max-w-md mx-auto">{description}</p>}
    {actionText && onAction && (
      <div className="pt-1">
        <Button variant="secondary" size="md" onClick={onAction}>
          {actionText}
        </Button>
      </div>
    )}
    {children && <div className="pt-3">{children}</div>}
  </div>
);
