import React from 'react';
import { Skeleton } from './Skeleton.js';

export interface ProductCardSkeletonProps {
  viewMode?: 'grid' | 'list';
  compact?: boolean;
}

export const ProductCardSkeleton: React.FC<ProductCardSkeletonProps> = ({
  viewMode = 'grid',
  compact = false,
}) => {
  if (viewMode === 'list') {
    return (
      <div className="bg-card rounded-card border border-line shadow-card p-4 flex flex-col sm:flex-row items-center gap-4">
        <Skeleton className="w-full sm:w-40 h-40 rounded-input shrink-0" />
        <div className="flex-1 min-w-0 w-full space-y-3">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <div className="flex items-center justify-between gap-4 pt-2">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-11 w-32 rounded-pill" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-card rounded-card border border-line shadow-card flex flex-col justify-between ${compact ? 'p-3 space-y-2.5' : 'p-3.5 space-y-3'}`}>
      <div className="space-y-2.5">
        <Skeleton className="aspect-square w-full rounded-input" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <div className="space-y-2.5 pt-1">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-11 w-full rounded-pill" />
      </div>
    </div>
  );
};
