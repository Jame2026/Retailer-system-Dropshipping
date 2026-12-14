import React from 'react';
import { Link } from 'react-router-dom';

/** Short home banner: one heading, one action, no carousel. */
export const HomeIntroBanner: React.FC = () => (
  <section className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 pb-3">
    <div className="rounded-panel bg-ink px-4 py-4 sm:px-8 sm:py-6 flex items-center justify-between gap-4">
      <h1 className="text-ds-title sm:text-ds-display font-bold text-white tracking-tight leading-tight">
        Everything you need
      </h1>
      <Link
        to="/shop"
        className="shrink-0 inline-flex items-center justify-center min-h-[44px] px-5 rounded-pill bg-white text-ink text-ds-body font-semibold hover:bg-primary-tint transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
      >
        Shop all
      </Link>
    </div>
  </section>
);
