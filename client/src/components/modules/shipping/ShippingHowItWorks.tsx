import React from 'react';
import { Package, Plane, Home } from 'lucide-react';
import { GuideBanner } from '../../common/GuideBanner.js';

export const ShippingHowItWorks: React.FC = () => (
  <GuideBanner
    title="Shipping & Freight Engine"
    badgeText="Guide"
    subtitle="Live supplier freight rates, transit times, and delivery routes"
    steps={[
      {
        badge: 'Step 1',
        title: 'Warehouse Packaging',
        description: 'Supplier inspects, weighs, and boxes order (24h).',
        icon: Package,
        tone: 'brand',
      },
      {
        badge: 'Step 2',
        title: 'Air Freight & Customs',
        description: 'Direct air line haul to destination customs (3–6 days).',
        icon: Plane,
        tone: 'brand',
      },
      {
        badge: 'Step 3',
        title: 'Doorstep Delivery',
        description: 'Final-mile carrier delivery (USPS/DHL) with tracking.',
        icon: Home,
        tone: 'emerald',
      },
    ]}
  />
);
