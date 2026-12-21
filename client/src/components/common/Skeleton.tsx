import React from 'react';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  variant?: 'rectangular' | 'circular' | 'rounded';
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className = '',
  variant = 'rounded',
  ...props
}) => {
  const variantStyles = {
    rectangular: 'rounded-none',
    circular: 'rounded-pill',
    rounded: 'rounded-input',
  };

  return (
    <div
      className={`animate-shimmer border border-line/60 ${variantStyles[variant]} ${className}`}
      aria-hidden="true"
      {...props}
    />
  );
};
