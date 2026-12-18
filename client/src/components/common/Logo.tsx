import React from 'react';
import { BrandEmblem } from './brand/BrandEmblem.js';
import { BRAND_NAME, SEASON_STYLES, type LogoSeason } from '../../config/brandSeasons.js';
import { useLogoSeason } from '../../hooks/useBrand.js';

export interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  variant?: 'horizontal' | 'stacked';
  /** 'admin' adds a small "Store Manager" line under the name. */
  mode?: 'admin' | 'storefront';
  /** The logo sits on a dark background. */
  inverted?: boolean;
  /** Show this season instead of the one admins chose (used by the admin preview). */
  season?: LogoSeason;
}

const SIZES = {
  sm: { emblem: 'h-8', word: 'text-[13px]', sub: 'text-[8px]', stackEmblem: 'h-12', stackWord: 'text-base' },
  md: { emblem: 'h-10', word: 'text-[15px]', sub: 'text-[9px]', stackEmblem: 'h-16', stackWord: 'text-lg' },
  lg: { emblem: 'h-12', word: 'text-lg', sub: 'text-[10px]', stackEmblem: 'h-20', stackWord: 'text-2xl' },
  xl: { emblem: 'h-16', word: 'text-2xl', sub: 'text-xs', stackEmblem: 'h-28', stackWord: 'text-3xl' },
} as const;

/** Hao Haang logo (DS-57): the seasonal HH oval and the spaced serif wordmark. */
export const Logo: React.FC<LogoProps> = ({
  className = '',
  size = 'md',
  showText = true,
  variant = 'horizontal',
  mode = 'storefront',
  inverted = false,
  season: seasonOverride,
}) => {
  const chosen = useLogoSeason();
  const season = seasonOverride ?? chosen;
  const style = SEASON_STYLES[season];
  const s = SIZES[size];
  const stacked = variant === 'stacked';
  const wordColor = inverted ? style.ink : style.fill;

  return (
    <div
      className={`flex select-none ${stacked ? 'flex-col items-center gap-3 text-center' : 'items-center gap-3'} ${className}`}
      data-season={season}
    >
      <BrandEmblem
        season={season}
        title={showText ? undefined : BRAND_NAME}
        className={`${stacked ? s.stackEmblem : s.emblem} w-auto shrink-0 transition-[filter] duration-300`}
      />
      {showText && (
        <div className={`flex flex-col ${stacked ? 'items-center' : 'items-start'}`}>
          <span
            className={`font-brand ${stacked ? s.stackWord : s.word} uppercase leading-none tracking-[0.32em] transition-colors duration-300`}
            style={{ color: wordColor }}
          >
            {BRAND_NAME}
          </span>
          {mode === 'admin' && (
            <span className={`${s.sub} mt-1.5 font-semibold uppercase tracking-[0.24em] ${inverted ? 'text-white/60' : 'text-slate-500'}`}>
              Store Manager
            </span>
          )}
        </div>
      )}
    </div>
  );
};
