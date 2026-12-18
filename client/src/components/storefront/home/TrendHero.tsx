import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ListOrdered } from 'lucide-react';
import { formatCurrency } from '../../../utils/formatCurrency.js';
import type { EuropeTrendingItem } from '../../../types/trending.types.js';
import { useRotatingIndex } from '../../../hooks/useRotatingIndex.js';
import { TrendHeroBackdrop } from './TrendHeroBackdrop.js';

export interface TrendHeroProps {
  topItems: EuropeTrendingItem[];
  loading: boolean;
  onShopTrending: () => void;
}

const SPOTLIGHT_LAYOUT = [
  'col-span-2 row-span-2 aspect-square',
  'aspect-square',
  'aspect-square',
];

/** How long each trending product holds the big tile (and the background). */
const ROTATE_MS = 6000;

const SpotlightTile: React.FC<{ item: EuropeTrendingItem; className: string }> = ({ item, className }) => (
  <Link
    to={`/shop/${item.id}`}
    className={`group relative overflow-hidden rounded-[var(--radius-panel)] bg-white shadow-card-hover ${className}`}
  >
    {/* Keyed by product so a swap remounts the photo and fades it in. */}
    <img
      key={item.id}
      src={item.image}
      alt={item.title}
      loading="eager"
      className="h-full w-full animate-fade-in object-cover transition-transform duration-500 group-hover:scale-105"
    />
    <span className="absolute left-3 top-3 rounded-full bg-deep/85 px-2.5 py-1 text-xs font-semibold text-white">
      Top {item.rank}
    </span>
    <span className="absolute bottom-3 right-3 rounded-full bg-white/95 px-3 py-1 text-sm font-bold text-ink shadow-sm">
      {formatCurrency(item.price)}
    </span>
  </Link>
);

const SpotlightSkeleton: React.FC = () => (
  <div className="grid grid-cols-3 grid-rows-2 gap-3" aria-hidden="true">
    {SPOTLIGHT_LAYOUT.map((layout, slot) => (
      <div key={slot} className={`animate-pulse rounded-[var(--radius-panel)] bg-white/10 ${layout}`} />
    ))}
  </div>
);

export const TrendHero: React.FC<TrendHeroProps> = ({ topItems, loading, onShopTrending }) => {
  const spotlight = topItems.slice(0, SPOTLIGHT_LAYOUT.length);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const { index: activeIndex, select } = useRotatingIndex(spotlight.length, ROTATE_MS, hovered || focused);
  // The playing product takes the big tile (#1, then #2, then #3); the others keep rank order beside it.
  const tiles = spotlight.length
    ? [spotlight[activeIndex], ...spotlight.filter((_, index) => index !== activeIndex)]
    : [];

  return (
    <section
      className="relative overflow-hidden bg-deep pt-[72px] text-white"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      {spotlight.length > 0 ? (
        <TrendHeroBackdrop items={spotlight} activeIndex={activeIndex} />
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_80%_at_85%_20%,rgb(var(--color-primary)/0.45),transparent_70%)]"
        />
      )}
      <div className="relative mx-auto grid max-w-[1920px] grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 lg:px-10 2xl:px-14 lg:grid-cols-12 lg:py-16">
        <div className="space-y-6 lg:col-span-6">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">
            Trending across Europe · Updated daily
          </p>
          <h1 className="font-display text-5xl font-semibold leading-[1.02] tracking-tight sm:text-6xl">
            Europe&rsquo;s
            <span className="block italic text-accent">Trending</span>
            Picks
          </h1>
          <p className="max-w-md text-base leading-relaxed text-white/75">
            The products shoppers are choosing right now, ranked every day from supplier demand,
            European search trends and EU warehouse stock.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onShopTrending}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              Shop trending <ArrowRight className="h-4 w-4" />
            </button>
            <a
              href="#how-we-rank"
              className="inline-flex items-center gap-2 rounded-full border border-white/40 px-6 py-3 text-sm font-semibold text-white transition-colors hover:border-white hover:bg-white/10"
            >
              <ListOrdered className="h-4 w-4" /> How we rank
            </a>
          </div>
        </div>

        {(loading || topItems.length > 0) && (
          <div className="lg:col-span-6">
            {loading ? (
              <SpotlightSkeleton />
            ) : (
              <>
                <div className="grid grid-cols-3 grid-rows-2 gap-3">
                  {tiles.map((item, slot) => (
                    <SpotlightTile key={slot} item={item} className={SPOTLIGHT_LAYOUT[slot]} />
                  ))}
                </div>
                {spotlight.length > 1 && (
                  <div className="mt-4 flex justify-center gap-1" role="group" aria-label="Featured product">
                    {spotlight.map((item, index) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => select(index)}
                        aria-pressed={index === activeIndex}
                        aria-label={`Feature Top ${item.rank} ${item.title}`}
                        className="group flex h-6 items-center px-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <span
                          className={`block h-1.5 rounded-full transition-all duration-300 ${
                            index === activeIndex ? 'w-7 bg-primary' : 'w-1.5 bg-white/40 group-hover:bg-white/70'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
