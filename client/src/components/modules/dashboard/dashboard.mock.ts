import { DashboardRow } from './dashboard.types.js';

export const DEFAULT_DASHBOARD_ROWS: DashboardRow[] = [
  {
    id: '1',
    orderNumber: 'RET-1001',
    customer: 'Sarah Connor',
    initials: 'SC',
    countryCode: 'US',
    status: 'Issue',
    total: '$131.48',
    action: 'Retry',
  },
  {
    id: '2',
    orderNumber: 'RET-1002',
    customer: 'John Doe',
    initials: 'JD',
    countryCode: 'US',
    status: 'Issue',
    total: '$76.50',
    action: 'Retry',
  },
  {
    id: '3',
    orderNumber: 'RET-1003',
    customer: 'Michael Scott',
    initials: 'MS',
    countryCode: 'US',
    status: 'Shipped',
    total: '$84.20',
    action: 'Sync',
  },
];
