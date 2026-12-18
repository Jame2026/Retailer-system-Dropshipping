import React from 'react';
import { CalendarClock, Clock, ShieldCheck, Truck, Warehouse } from 'lucide-react';
import { FREE_SHIPPING_THRESHOLD } from '../../../utils/storeOrders.js';

// Each claim matches a rule the store enforces; do not add promises the backend does not keep.
const TRUST_ITEMS = [
  { icon: CalendarClock, title: 'Trending picks', detail: 'Re-ranked every day' },
  { icon: Warehouse, title: 'EU warehouse stock', detail: 'Flagged on each product' },
  { icon: Truck, title: 'Free shipping', detail: `On orders $${FREE_SHIPPING_THRESHOLD}+` },
  { icon: Clock, title: '6-hour cancel', detail: 'Change your mind, free' },
  { icon: ShieldCheck, title: 'Verified totals', detail: 'Prices checked at checkout' },
];

export const TrendTrustStrip: React.FC = () => (
  <div className="border-t border-white/10 bg-deep text-white">
    <ul className="mx-auto grid max-w-[1920px] grid-cols-2 gap-y-5 px-4 pb-12 pt-6 sm:px-6 lg:px-10 2xl:px-14 md:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-white/15">
      {TRUST_ITEMS.map(({ icon: Icon, title, detail }) => (
        <li key={title} className="flex items-center gap-3 lg:justify-center lg:px-4">
          <Icon className="h-7 w-7 shrink-0 text-accent" strokeWidth={1.5} aria-hidden="true" />
          <div className="leading-tight">
            <p className="text-sm font-semibold">{title}</p>
            <p className="text-xs text-white/65">{detail}</p>
          </div>
        </li>
      ))}
    </ul>
  </div>
);
