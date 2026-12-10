import React from 'react';
import { Truck, ShieldCheck, Award, Clock } from 'lucide-react';
import { FREE_SHIPPING_THRESHOLD } from '../../utils/storeOrders.js';

const ITEMS = [
  { icon: Truck, title: 'Free Shipping', desc: `On orders $${FREE_SHIPPING_THRESHOLD}+` },
  { icon: ShieldCheck, title: '6h Protection', desc: 'Cancel anytime in hold' },
  { icon: Award, title: 'Quality Checked', desc: 'Inspected before ship' },
  { icon: Clock, title: 'Live Tracking', desc: 'Real-time updates' },
];

export const HomeTrustBar: React.FC = () => (
  <div className="w-full border-b border-slate-200 bg-white">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {ITEMS.map(({ icon: Icon, title, desc }) => (
          <div key={title} className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-primary-tint text-primary-dark">
              <Icon className="w-4 h-4" />
            </div>
            <div className="leading-tight">
              <p className="text-xs font-semibold text-slate-900">{title}</p>
              <p className="text-xs text-slate-500">{desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);
