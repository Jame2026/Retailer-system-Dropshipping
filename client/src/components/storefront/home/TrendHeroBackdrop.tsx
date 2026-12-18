import React from 'react';
import type { EuropeTrendingItem } from '../../../types/trending.types.js';

export interface TrendHeroBackdropProps {
  items: EuropeTrendingItem[];
  activeIndex: number;
}

/**
 * The hero background is the trending product being shown: its photo, blurred and darkened,
 * so the colours change with the daily ranking. All layers are stacked and crossfaded; the
 * images are the same URLs as the spotlight tiles, so the browser loads them only once.
 */
export const TrendHeroBackdrop: React.FC<TrendHeroBackdropProps> = ({ items, activeIndex }) => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
    {items.map((item, index) => (
      <img
        key={item.id}
        src={item.image}
        alt=""
        decoding="async"
        className={`absolute inset-0 h-full w-full scale-110 transform-gpu object-cover blur-2xl saturate-[1.6] transition-opacity duration-[1400ms] ease-out motion-reduce:transition-none ${
          index === activeIndex ? 'opacity-100' : 'opacity-0'
        }`}
      />
    ))}

    {/* Warm-black fade: solid behind the headline, opening up behind the spotlight. */}
    <div className="absolute inset-0 bg-gradient-to-b from-deep/80 via-deep/65 to-deep/75 lg:bg-gradient-to-r lg:from-deep/95 lg:via-deep/60 lg:to-deep/10" />
    {/* Keeps the floating header's white links and icons readable on any photo. */}
    <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-deep/75 to-transparent" />
    {/* Settles the bottom into the next section. */}
    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-deep/70 to-transparent" />
  </div>
);
