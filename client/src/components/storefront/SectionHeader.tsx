import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export interface SectionHeaderProps {
  title: string;
  seeAllTo?: string;
  seeAllLabel?: string;
  action?: React.ReactNode;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  seeAllTo,
  seeAllLabel = 'See all',
  action,
}) => (
  <div className="flex items-center justify-between gap-4">
    <h2 className="text-ds-title font-bold text-ink tracking-tight">{title}</h2>
    <div className="flex items-center gap-2 shrink-0">
      {action}
      {seeAllTo && (
        <Link
          to={seeAllTo}
          className="inline-flex items-center gap-1 min-h-[44px] px-2 text-ds-body font-semibold text-primary hover:text-primary-dark transition-colors duration-150 ease-out rounded-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
        >
          <span>{seeAllLabel}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  </div>
);
