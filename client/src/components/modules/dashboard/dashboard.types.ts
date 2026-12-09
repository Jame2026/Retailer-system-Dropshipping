import { Order } from '../../../types/order.types.js';

export interface DashboardRow {
  id: string;
  orderNumber: string;
  customer: string;
  initials: string;
  countryCode: string;
  status: 'Issue' | 'Shipped' | 'Failed' | 'Hold' | 'Cancelled' | 'Processing';
  total: string;
  action: 'Release' | 'Retry' | 'Sync' | 'View';
  rawOrder?: Order;
}
