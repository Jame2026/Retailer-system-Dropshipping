import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency.js';
import type { ProductItem } from './ProductCard.js';

const SLIDES = [
  { eyebrow: 'Just landed', title: 'Fresh finds for every day', text: 'Clear pricing, tracked delivery and a 6-hour free cancellation window.', cta: 'Shop new arrivals', to: '/shop?sortBy=newest', bg: 'from-primary to-[#0a4f47]' },
  { eyebrow: 'Hot right now', title: 'Trending picks, all in one place', text: 'See what other shoppers are adding to their carts this week.', cta: 'See trending', to: '/shop?tag=Trending', bg: 'from-[#0F3D3E] to-primary' },
  { eyebrow: 'Customer favourites', title: 'Popular products you will love', text: 'Browse the most-viewed items across home, tech and wardrobe.', cta: 'Browse popular', to: '/shop?tag=Popular', bg: 'from-[#0a4f47] to-[#0F3D3E]' },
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
  const ctrl = 'absolute top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/90 text-slate-800 shadow-md hover:bg-white hover:scale-105 transition flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured promotions"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="relative overflow-hidden rounded-panel shadow-card h-full min-h-[300px] sm:min-h-[360px] bg-neutral"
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
            <div className="absolute -right-16 -top-16 w-72 h-72 rounded-full bg-accent/15 blur-2xl" aria-hidden="true" />
            <div className="absolute -left-10 -bottom-20 w-64 h-64 rounded-full bg-secondary/15 blur-2xl" aria-hidden="true" />
            <div className="relative h-full grid sm:grid-cols-[1.15fr_0.85fr] items-center gap-5 px-6 sm:px-12 py-8">
              <div className="space-y-3 text-white">
                <span className="badge badge-sm border-0 bg-black/25 text-white font-semibold px-3 py-3">{s.eyebrow}</span>
                <h2 className="text-2xl sm:text-4xl font-extrabold leading-tight tracking-tight">{s.title}</h2>
                <p className="text-sm sm:text-base text-white max-w-md">{s.text}</p>
                <Link to={s.to} tabIndex={active ? 0 : -1} className="btn btn-secondary rounded-full px-6 mt-2 gap-2 shadow-lg hover:scale-[1.03] transition-transform">
                  {s.cta} <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
              <div className="hidden sm:block">
                {loading || !product ? (
                  <div className="aspect-[4/5] max-h-[280px] mx-auto rounded-2xl bg-white/10 animate-pulse" aria-hidden="true" />
                ) : (
                  <Link
                    to={`/shop/${product.id}`}
                    tabIndex={active ? 0 : -1}
                    className="group block max-w-[240px] mx-auto bg-white rounded-2xl p-3 shadow-2xl -rotate-2 hover:rotate-0 transition-transform duration-300"
                  >
                    <div className="aspect-square rounded-xl bg-base-200 p-3 overflow-hidden">
                      <img src={product.image} alt={product.title} loading="lazy" className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300" />
                    </div>
                    <p className="mt-2.5 text-xs font-medium text-slate-800 line-clamp-1">{product.title}</p>
                    <p className="text-base font-extrabold text-primary-dark">{formatCurrency(product.price)}</p>
                  </Link>
                )}
              </div>
            </div>
          </div>
        );
      })}

      <button type="button" aria-label="Previous slide" onClick={() => go(index - 1)} className={`${ctrl} left-3`}>
        <ChevronLeft className="w-5 h-5" />
      </button>
      <button type="button" aria-label="Next slide" onClick={() => go(index + 1)} className={`${ctrl} right-3`}>
        <ChevronRight className="w-5 h-5" />
      </button>

      <button type="button" onClick={() => setUserPaused((v) => !v)} aria-label={userPaused ? 'Play slideshow' : 'Pause slideshow'} className="absolute bottom-2 right-3 z-10 w-8 h-8 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">{userPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}</button>
      <div className="absolute bottom-3 left-0 right-0 z-10 flex justify-center gap-2">
        {SLIDES.map((s, i) => (
          <button
            key={s.to}
            type="button"
            aria-label={`Go to slide ${i + 1}`}
            aria-current={i === index}
            onClick={() => go(i)}
            className={`h-2 rounded-full transition-all ${i === index ? 'w-7 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'}`}
          />
        ))}
      </div>
    </section>
  );
};