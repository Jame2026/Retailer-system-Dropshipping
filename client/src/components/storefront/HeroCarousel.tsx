import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency.js';
import type { ProductItem } from './ProductCard.js';

const SLIDES = [
  { eyebrow: 'New arrivals', title: 'Fresh finds, every day', text: 'Browse the newest products added to the store.', cta: 'Shop new arrivals', to: '/shop?sortBy=newest', bg: 'from-primary to-[#0a4f47]' },
  { eyebrow: 'Trending now', title: 'What shoppers love right now', text: 'Hand-picked trending products from the catalog.', cta: 'See trending', to: '/shop?tag=Trending', bg: 'from-[#0F3D3E] to-primary' },
  { eyebrow: 'Popular picks', title: 'Customer favourites', text: 'The most-viewed items across home, tech and wardrobe.', cta: 'Browse popular', to: '/shop?tag=Popular', bg: 'from-[#0a4f47] to-[#0F3D3E]' },
];

interface HeroCarouselProps {
  products: ProductItem[];
  loading?: boolean;
}

export const HeroCarousel: React.FC<HeroCarouselProps> = ({ products, loading = false }) => {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const go = useCallback((n: number) => setIndex((n + SLIDES.length) % SLIDES.length), []);

  useEffect(() => {
    if (paused || userPaused || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % SLIDES.length), 7000);
    return () => window.clearInterval(id);
  }, [paused, userPaused]);

  const arrow = 'absolute top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/90 text-slate-800 shadow-md hover:bg-white transition flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';
  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured promotions"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="relative overflow-hidden rounded-panel shadow-card h-[320px] sm:h-[340px] bg-neutral"
    >
      {SLIDES.map((s, i) => {
        const active = i === index;
        const product = products[i];
        return (
          <div
            key={s.to}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${SLIDES.length}`}
            aria-hidden={!active}
            className={`absolute inset-0 bg-gradient-to-br ${s.bg} transition-opacity duration-500 ${active ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
          >
            <div className="relative h-full flex items-center gap-8 px-14 sm:px-20 pb-10">
              <div className="flex-1 min-w-0 space-y-3 text-white">
                <span className="inline-block rounded-full bg-black/25 px-3 py-1 text-xs font-semibold">{s.eyebrow}</span>
                <h2 className="text-2xl sm:text-[32px] font-extrabold leading-tight tracking-tight text-balance">{s.title}</h2>
                <p className="text-sm sm:text-[15px] text-white max-w-sm">{s.text}</p>
                <Link to={s.to} tabIndex={active ? 0 : -1} className="btn btn-secondary rounded-full px-6 mt-1 gap-2 shadow-md">
                  {s.cta} <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
              <div className="hidden md:block w-[190px] shrink-0">
                {loading || !product ? (
                  <div className="aspect-[4/5] rounded-2xl bg-white/10 animate-pulse" aria-hidden="true" />
                ) : (
                  <Link to={`/shop/${product.id}`} tabIndex={active ? 0 : -1} className="group block bg-white rounded-2xl p-3 shadow-lg hover:shadow-xl transition-shadow">
                    <div className="aspect-square rounded-xl bg-base-200 p-2 overflow-hidden">
                      <img src={product.image} alt={product.title} loading="lazy" className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300" />
                    </div>
                    <p className="mt-2 text-xs font-medium text-slate-800 line-clamp-1">{product.title}</p>
                    <p className="text-base font-extrabold text-primary-dark">{formatCurrency(product.price)}</p>
                  </Link>
                )}
              </div>
            </div>
          </div>
        );
      })}
      <button type="button" aria-label="Previous slide" onClick={() => go(index - 1)} className={`${arrow} left-3`}>
        <ChevronLeft className="w-5 h-5" />
      </button>
      <button type="button" aria-label="Next slide" onClick={() => go(index + 1)} className={`${arrow} right-3`}>
        <ChevronRight className="w-5 h-5" />
      </button>

      <div className="absolute bottom-3 left-0 right-0 z-10 flex justify-center items-center gap-2">
        {SLIDES.map((s, i) => (
          <button
            key={s.to}
            type="button"
            aria-label={`Go to slide ${i + 1}`}
            aria-current={i === index}
            onClick={() => go(i)}
            className={`h-2 rounded-full transition-all ${i === index ? 'w-6 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'}`}
          />
        ))}
        <button
          type="button"
          onClick={() => setUserPaused((v) => !v)}
          aria-label={userPaused ? 'Play slideshow' : 'Pause slideshow'}
          className="ml-2 w-6 h-6 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          {userPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
        </button>
      </div>
    </section>
  );
};