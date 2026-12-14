import React, { useEffect, useState } from 'react';
import { ArrowUp, ShoppingBag } from 'lucide-react';
import { useCart } from '../../context/CartContext.js';

export const FloatingActions: React.FC = () => {
  const { totalItems, setIsCartOpen } = useCart();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 300);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed bottom-20 md:bottom-6 right-5 z-40 flex flex-col items-center gap-2 animate-fade-up">
      {totalItems > 0 && (
        <button type="button" onClick={() => setIsCartOpen(true)}
          className="relative hidden md:flex items-center gap-2 px-4 py-2.5 bg-primary hover:bg-primary-dark text-white rounded-full shadow-lg text-xs font-semibold transition-colors">
          <ShoppingBag className="w-4 h-4" />
          Cart
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
            {totalItems}
          </span>
        </button>
      )}
      <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Scroll to top"
        title="Scroll to top"
        className="p-2.5 bg-white text-slate-600 hover:text-primary-dark rounded-full shadow-md border border-slate-200 transition-colors">
        <ArrowUp className="w-4 h-4" />
      </button>
    </div>
  );
};
