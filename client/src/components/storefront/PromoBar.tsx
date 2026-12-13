import React from 'react';
import { Link } from 'react-router-dom';
import { Truck, ShieldCheck, RotateCcw, Headset } from 'lucide-react';

const PROMOS = [
  { icon: Truck, text: 'Tracked worldwide delivery' },
  { icon: ShieldCheck, text: '6-hour free cancellation' },
  { icon: RotateCcw, text: 'Easy returns' },
];

/** Thin top strip: brand promises on the left, support links on the right. */
export const PromoBar: React.FC = () => (
  <div className="bg-neutral text-neutral-content text-[12px]">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-4">
      <ul className="flex items-center gap-5 overflow-hidden whitespace-nowrap">
        {PROMOS.map(({ icon: Icon, text }, i) => (
          <li key={text} className={`items-center gap-1.5 ${i === 0 ? 'flex' : 'hidden md:flex'}`}>
            <Icon className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
            <span className="font-medium">{text}</span>
          </li>
        ))}
      </ul>
      <nav aria-label="Support links" className="hidden sm:flex items-center gap-4 shrink-0">
        <Link to="/contact" className="inline-flex items-center gap-1.5 hover:text-accent transition-colors">
          <Headset className="w-3.5 h-3.5" aria-hidden="true" /> Help &amp; Contact
        </Link>
        <Link to="/policies/shipping" className="hover:text-accent transition-colors">Shipping</Link>
        <Link to="/policies/refunds" className="hover:text-accent transition-colors">Returns</Link>
      </nav>
    </div>
  </div>
);