import React from 'react';
import type { EuropeTrendingItem } from '../../../types/trending.types.js';

export interface TrendHeroBackdropProps {
  items: EuropeTrendingItem[];
  activeIndex: number;
}

export const TrendHeroBackdrop: React.FC<TrendHeroBackdropProps> = ({ items, activeIndex }) => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
    {items.map((item, index) => (
      <img
        key={item.id}
        src={item.image}
        alt=""
        decoding="async"
        className={`absolute inset-0 h-full w-full object-cover object-center blur-[1px] saturate-[1.05] transition-opacity duration-[1400ms] ease-out motion-reduce:transition-none ${
          index === activeIndex ? 'opacity-100' : 'opacity-0'
        }`}
      />
    ))}

    <div className="absolute inset-0 bg-gradient-to-b from-deep/70 via-deep/50 to-deep/65 lg:bg-gradient-to-r lg:from-deep/85 lg:via-deep/30 lg:to-transparent" />
    <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-deep/75 to-transparent" />
    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-deep/70 to-transparent" />
  </div>
);
