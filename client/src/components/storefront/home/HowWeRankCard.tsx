import React from 'react';
import { MARKET_NAMES, type EuropeMarket } from '../../../types/trending.types.js';

const RANKING_SIGNALS = [
  { label: 'Search trends', detail: "Matches today's top Google searches in a European market" },
  { label: 'EU stock', detail: 'Held in a supplier warehouse in Europe' },
  { label: 'Demand', detail: 'How widely the product is stocked by stores worldwide' },
];

export const HowWeRankCard: React.FC<{ unavailableMarkets: EuropeMarket[] }> = ({ unavailableMarkets }) => (
  <aside
    id="how-we-rank"
    aria-labelledby="how-we-rank-heading"
    className="relative col-span-2 flex scroll-mt-24 flex-col justify-between overflow-hidden rounded-[var(--radius-card)] bg-deep p-5 text-white lg:col-span-1"
  >
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_70%_at_100%_100%,rgb(var(--color-primary)/0.55),transparent_70%)]"
    />
    <div className="relative space-y-3">
      <h3 id="how-we-rank-heading" className="font-display text-2xl font-semibold leading-tight">
        How we <span className="italic text-accent">rank</span>
      </h3>
      <ol className="space-y-2.5">
        {RANKING_SIGNALS.map((signal, index) => (
          <li key={signal.label} className="flex gap-2.5 text-xs leading-snug text-white/75">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/20 text-[11px] font-bold text-accent">
              {index + 1}
            </span>
            <span>
              <strong className="font-semibold text-white">{signal.label}.</strong> {signal.detail}
            </span>
          </li>
        ))}
      </ol>
    </div>
    <p className="relative mt-4 text-[11px] leading-snug text-white/55">
      Re-ranked once a day.
      {unavailableMarkets.length > 0 &&
        ` Search trends for ${unavailableMarkets.map((m) => MARKET_NAMES[m]).join(', ')} were unavailable today.`}
    </p>
  </aside>
);
