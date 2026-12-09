import React from 'react';
import { ShoppingBag, Zap, CheckCircle2 } from 'lucide-react';
import { GuideBanner } from '../../common/GuideBanner.js';

export const CatalogHowItWorks: React.FC = () => (
  <GuideBanner
    title="Product & Supplier Routing"
    badgeText="Guide"
    subtitle="How store products link to CJ Dropshipping for automated fulfillment"
    steps={[
      {
        badge: 'Step 1',
        title: 'Customer Order',
        description: 'Each storefront product maps to a verified supplier SKU for instant order resolution.',
        icon: ShoppingBag,
        tone: 'brand',
      },
      {
        badge: 'Step 2',
        title: 'Auto-Dispatch',
        description: 'Held for the 6-hour cancellation buffer, then auto-submitted directly to CJ factory lines.',
        icon: Zap,
        tone: 'amber',
      },
      {
        badge: 'Step 3',
        title: 'Tracking & Margin',
        description: 'Tracking numbers sync to your customer automatically while you keep the net margin.',
        icon: CheckCircle2,
        tone: 'emerald',
      },
    ]}
  />
);
