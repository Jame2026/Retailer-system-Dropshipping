import React from 'react';
import { Package, Zap, ShieldAlert, Sparkles } from 'lucide-react';
import { GuideBanner } from '../../common/GuideBanner.js';

export const PricingHowItWorks: React.FC = () => (
  <GuideBanner
    title="Pricing & Retail Markup Engine"
    badgeText="Formula Guide"
    subtitle="Formula: (Wholesale Cost + Shipping) × Multiplier + Buffer → Charm Price"
    toggleLabel="Show Formula"
    steps={[
      {
        badge: 'Base Cost',
        title: 'Wholesale Item',
        description: 'Factory wholesale price charged by supplier.',
        icon: Package,
        tone: 'brand',
      },
      {
        badge: 'Multiplier',
        title: 'Profit & Ads',
        description: 'Multiplies landed cost to cover marketing and margin.',
        icon: Zap,
        tone: 'brand',
      },
      {
        badge: 'Buffer ($)',
        title: 'Freight Cushion',
        description: 'Protects profit against shipping rate shifts.',
        icon: ShieldAlert,
        tone: 'amber',
      },
      {
        badge: 'Charm Ending',
        title: '.99 Psychological',
        description: 'Optional retail rounding for higher conversion.',
        icon: Sparkles,
        tone: 'emerald',
      },
    ]}
  />
);
