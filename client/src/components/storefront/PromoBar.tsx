import React from 'react';
import { Link } from 'react-router-dom';
import { Truck } from 'lucide-react';
import { FREE_SHIPPING_THRESHOLD } from '../../utils/storeOrders.js';

/** Slim top strip: one announcement on the left, help links on the right. */
export const PromoBar: React.FC = () => (
  <div className="bg-neutral text-neutral-content text-[12px]">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 h-8 flex items-center justify-between gap-4">
      <p className="inline-flex items-center gap-1.5 font-medium">
        <Truck className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
        Free shipping on orders over ${FREE_SHIPPING_THRESHOLD}
      </p>
      <nav aria-label="Support links" className="hidden sm:flex items-center gap-4">
        <Link to="/contact" className="hover:text-accent transition-colors">Help &amp; Contact</Link>
        <Link to="/policies/shipping" className="hover:text-accent transition-colors">Shipping</Link>
        <Link to="/policies/refunds" className="hover:text-accent transition-colors">Returns</Link>
      </nav>
    </div>
  </div>
);