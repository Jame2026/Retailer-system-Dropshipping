import React from 'react';
import { Truck, ShieldCheck, PackageCheck, BadgeCheck } from 'lucide-react';
import { FREE_SHIPPING_THRESHOLD } from '../../utils/storeOrders.js';

const ITEMS = [
  { icon: Truck, title: 'Free Shipping', desc: `On orders $${FREE_SHIPPING_THRESHOLD}+` },
  { icon: ShieldCheck, title: 'Order Protection', desc: 'After payment, before dispatch' },
  { icon: PackageCheck, title: 'Tracked Delivery', desc: 'Tracking after dispatch' },
  { icon: BadgeCheck, title: 'Clear Checkout', desc: 'Prices confirmed before ordering' },
];

export const HomeTrustBar: React.FC = () => (
  <section aria-label="Shopping benefits" className="w-full border-b border-slate-200/80 bg-white">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-4">
        {ITEMS.map(({ icon: Icon, title, desc }) => (
          <div key={title} className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-[#f0faf9] text-[#0a6b61]">
              <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
            </div>
            <div className="min-w-0 leading-snug">
              <p className="text-sm font-semibold text-slate-900">{title}</p>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>
);
