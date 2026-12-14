import React, { useEffect, useState } from 'react';
import { Check, ShoppingCart } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency.js';

interface StickyBuyBarProps {
  title: string;
  image: string;
  price: number;
  added: boolean;
  onAdd: () => void;
  onBuy: () => void;
  /** id of the main buy box; the bar appears once it scrolls out of view */
  watchId?: string;
}

/** Bottom bar that keeps price + purchase actions reachable on long product pages. */
export const StickyBuyBar: React.FC<StickyBuyBarProps> = ({ title, image, price, added, onAdd, onBuy, watchId = 'product-buy-box' }) => {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const el = document.getElementById(watchId);
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => {
      setShow(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [watchId]);

  if (!show) return null;

  return (
    <div role="region" aria-label="Quick purchase" className="fixed inset-x-0 bottom-16 md:bottom-0 z-30 bg-white/95 backdrop-blur border-t border-base-300 shadow-[0_-8px_24px_rgba(15,61,62,0.10)] animate-page-in">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center gap-3">
        <img src={image} alt="" className="w-11 h-11 rounded-lg bg-base-200 object-contain shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900 truncate">{title}</p>
          <p className="text-base font-extrabold text-primary-dark leading-tight">{formatCurrency(price)}</p>
        </div>
        <button type="button" onClick={onAdd} aria-label={added ? 'Added to cart' : 'Add to cart'} className="btn btn-outline btn-primary rounded-full px-5 gap-2">
          {added ? <Check className="w-4 h-4" aria-hidden="true" /> : <ShoppingCart className="w-4 h-4" aria-hidden="true" />}
          <span className="hidden sm:inline">{added ? 'Added' : 'Add to Cart'}</span>
        </button>
        <button type="button" onClick={onBuy} className="btn btn-primary rounded-full px-6 shadow-md">Buy Now</button>
      </div>
    </div>
  );
};