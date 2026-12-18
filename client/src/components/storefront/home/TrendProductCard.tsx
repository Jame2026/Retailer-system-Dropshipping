import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, ShoppingCart, Warehouse } from 'lucide-react';
import { formatCurrency, formatCategoryLabel } from '../../../utils/formatCurrency.js';
import { StoreProductModal } from '../StoreProductModal.js';
import type { EuropeTrendingItem } from '../../../types/trending.types.js';

/** CJ's placeholder category; showing it adds nothing. */
const UNCATEGORISED = 'General';

const FALLBACK_IMG = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80';

function trendBadgeText(item: EuropeTrendingItem): string | null {
  if (item.trendMarkets.length === 0) return null;
  return `Trending in ${item.trendMarkets.join(' · ')}`;
}

function stockBadgeText(item: EuropeTrendingItem): string | null {
  if (item.euStockMarkets.length === 0) return null;
  return `EU stock · ${item.euStockMarkets.join(' ')}`;
}

export const TrendProductCard: React.FC<{ item: EuropeTrendingItem }> = ({ item }) => {
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [imgSrc, setImgSrc] = useState(item.image);
  const trendBadge = trendBadgeText(item);
  const stockBadge = stockBadgeText(item);

  return (
    <article className="group flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-card shadow-card transition-shadow hover:shadow-card-hover">
      <Link to={`/shop/${item.id}`} className="relative block aspect-[4/3] overflow-hidden bg-primary-tint">
        <img
          src={imgSrc}
          alt={item.title}
          loading="lazy"
          onError={() => setImgSrc(FALLBACK_IMG)}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <span className="absolute left-2.5 top-2.5 rounded-full bg-deep/85 px-2 py-0.5 text-xs font-semibold text-white">
          Top {item.rank}
        </span>
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-3.5">
        {(trendBadge || stockBadge) && (
          <div className="flex flex-wrap gap-1.5">
            {trendBadge && (
              <span
                className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-on-primary"
                title={item.matchedKeyword ? `Matches today's search: “${item.matchedKeyword}”` : undefined}
              >
                <Flame className="h-3 w-3" aria-hidden="true" /> {trendBadge}
              </span>
            )}
            {stockBadge && (
              <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 px-2 py-0.5 text-[11px] font-semibold text-primary-dark">
                <Warehouse className="h-3 w-3" aria-hidden="true" /> {stockBadge}
              </span>
            )}
          </div>
        )}

        <Link to={`/shop/${item.id}`} className="min-w-0">
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-ink group-hover:text-primary-dark">
            {item.title}
          </h3>
          {item.category && item.category !== UNCATEGORISED && (
            <p className="mt-0.5 truncate text-xs text-body">{formatCategoryLabel(item.category, 'Trending')}</p>
          )}
        </Link>

        <div className="mt-auto flex items-center justify-between pt-1">
          <span className="text-base font-bold text-ink">{formatCurrency(item.price)}</span>
          <button
            type="button"
            onClick={() => setQuickViewOpen(true)}
            aria-label={`Choose options for ${item.title}`}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-white transition-colors hover:bg-primary hover:text-on-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <ShoppingCart className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {quickViewOpen && (
        <StoreProductModal product={item} isOpen={quickViewOpen} onClose={() => setQuickViewOpen(false)} />
      )}
    </article>
  );
};
