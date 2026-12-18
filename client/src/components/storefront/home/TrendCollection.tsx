import React, { forwardRef, useMemo, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { TrendProductCard } from './TrendProductCard.js';
import { HowWeRankCard } from './HowWeRankCard.js';
import { ProductGridSkeleton } from '../../common/ProductGridSkeleton.js';
import { ErrorState } from '../../common/ErrorState.js';
import { EmptyState } from '../../common/EmptyState.js';
import type { EuropeTrendingResult } from '../../../types/trending.types.js';

const INITIAL_VISIBLE = 7;

export interface TrendCollectionProps {
  data?: EuropeTrendingResult;
  loading: boolean;
  error: boolean;
  retrying: boolean;
  onRetry: () => void;
}

const updatedLabel = (fetchedAt?: string) =>
  fetchedAt
    ? `Updated ${new Date(fetchedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}`
    : '';

export const TrendCollection = forwardRef<HTMLElement, TrendCollectionProps>(
  ({ data, loading, error, retrying, onRetry }, ref) => {
    const navigate = useNavigate();
    const [showAll, setShowAll] = useState(false);

    const items = useMemo(() => data?.items ?? [], [data]);
    const shownItems = showAll ? items : items.slice(0, INITIAL_VISIBLE);
    const hiddenCount = items.length - shownItems.length;

    const renderGrid = () => {
      if (error) {
        return <ErrorState variant="card" title="Trending list unavailable" message="We couldn't load today's trending products." onRetry={onRetry} isRetrying={retrying} />;
      }
      if (loading) {
        return <ProductGridSkeleton count={8} className="grid grid-cols-2 gap-4 lg:grid-cols-4" />;
      }
      if (items.length === 0) {
        return <EmptyState title="Today's ranking is being prepared" description="Browse the full catalog while we gather today's trending products." actionText="Browse catalog" onAction={() => navigate('/shop')} />;
      }
      return (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {shownItems.map((item) => <TrendProductCard key={item.id} item={item} />)}
          <HowWeRankCard unavailableMarkets={data?.unavailableTrendMarkets ?? []} />
        </div>
      );
    };

    return (
      <section ref={ref} aria-labelledby="trending-heading" className="relative -mt-6 rounded-t-[28px] bg-surface">
        <div className="mx-auto grid max-w-[1920px] grid-cols-1 gap-8 px-4 py-12 sm:px-6 lg:px-10 2xl:px-14 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-3">
            <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.22em] text-primary-dark">
              Trending now <span aria-hidden="true" className="h-px w-12 bg-primary/50" />
            </p>
            <h2 id="trending-heading" className="font-display text-4xl font-semibold leading-tight text-ink">
              Discover Europe&rsquo;s top picks
            </h2>
            <p className="text-sm leading-relaxed text-body">
              From supplier best-sellers to today&rsquo;s searches in Germany, France, the UK, Italy and Spain.
            </p>
            {data?.fetchedAt && <p className="text-xs font-medium text-body">{updatedLabel(data.fetchedAt)}</p>}
            <NavLink
              to="/shop"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              Explore all products <ArrowRight className="h-4 w-4" />
            </NavLink>
          </div>

          <div className="space-y-5 lg:col-span-9">
            {renderGrid()}
            {!loading && !error && hiddenCount > 0 && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAll(true)}
                  className="rounded-full border border-primary px-5 py-2 text-sm font-semibold text-primary-dark transition-colors hover:bg-primary hover:text-on-primary"
                >
                  Show {hiddenCount} more
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  },
);

TrendCollection.displayName = 'TrendCollection';
