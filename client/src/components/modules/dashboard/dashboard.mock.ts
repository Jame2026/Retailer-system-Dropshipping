import { DashboardRow } from "./dashboard.types";
export const DEFAULT_DASHBOARD_ROWS: DashboardRow[] = [{
  id: '1',
  orderNumber: 'RET-1001',
  customer: 'Sarah Connor',
  avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=64&h=64&fit=crop&crop=face',
  countryCode: 'US',
  status: 'Issue',
  total: '$131.48',
  action: 'Resolve'
}, {
  id: '2',
  orderNumber: 'RET-1002',
  customer: 'John Doe',
  avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=64&h=64&fit=crop&crop=face',
  countryCode: 'US',
  status: 'Issue',
  total: '$76.50',
  action: 'Resolve'
}, {
  id: '3',
  orderNumber: 'RET-1003',
  customer: 'Michael Scott',
  avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=64&h=64&fit=crop&crop=face',
  countryCode: 'US',
  status: 'Shipped',
  total: '$84.20',
  action: 'Retry'
}, {
  id: '4',
  orderNumber: 'RET-1004',
  customer: 'Jessica Davis',
  avatarUrl: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=64&h=64&fit=crop&crop=face',
  countryCode: 'US',
  status: 'Issue',
  total: '$64.00',
  action: 'Resolve'
}, {
  id: '5',
  orderNumber: 'RET-1005',
  customer: 'David Miller',
  avatarUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=64&h=64&fit=crop&crop=face',
  countryCode: 'US',
  status: 'Failed',
  total: '$112.50',
  action: 'Resolve'
}];
