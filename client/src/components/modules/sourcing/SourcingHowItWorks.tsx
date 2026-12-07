import React from 'react';
import { Search, FileEdit, Factory, Store } from 'lucide-react';
import { GuideBanner } from '../../common/GuideBanner.js';

export const SourcingHowItWorks: React.FC = () => (
  <GuideBanner
    title="Factory Sourcing Engine"
    badgeText="Guide"
    subtitle="Source any trending product from AliExpress or 1688 factory-direct"
    steps={[
      {
        badge: 'Step 1',
        title: 'Find Product URL',
        description: 'Copy URL from AliExpress, 1688, Amazon, or TikTok.',
        icon: Search,
        tone: 'brand',
      },
      {
        badge: 'Step 2',
        title: 'Submit Request',
        description: 'Input target cost and daily order volume expectations.',
        icon: FileEdit,
        tone: 'brand',
      },
      {
        badge: 'Step 3',
        title: 'Factory Quote',
        description: 'Supplier verifies manufacturer and returns wholesale pricing (24h).',
        icon: Factory,
        tone: 'amber',
      },
      {
        badge: 'Step 4',
        title: 'Auto-Sync Store',
        description: 'Import product variants and start selling right away.',
        icon: Store,
        tone: 'emerald',
      },
    ]}
  />
);
