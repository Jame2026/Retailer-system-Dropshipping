import { Order } from '../../../types/order.types.js';
import { DashboardRow } from './dashboard.types.js';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function mapOrderToDashboardRow(o: Order): DashboardRow {
  let statusLabel: DashboardRow['status'] = 'Issue';
  let actionLabel: DashboardRow['action'] = 'Retry';

  if (o.status === 'SHIPPED' || o.status === 'DELIVERED') {
    statusLabel = 'Shipped';
    actionLabel = 'Sync';
  } else if (['DISPATCHED_TO_SUPPLIER', 'PROCESSING', 'SUPPLIER_PROCESSING'].includes(o.status)) {
    statusLabel = 'Processing';
    actionLabel = 'Sync';
  } else if (o.status === 'PENDING_HOLD' || o.status === 'HOLD_EXPIRED') {
    statusLabel = 'Hold';
    actionLabel = 'Release';
  } else if (o.status === 'CANCELLED') {
    statusLabel = 'Cancelled';
    actionLabel = 'View';
  } else if (o.status === 'FAILED_BILLING') {
    statusLabel = 'Failed';
    actionLabel = 'Retry';
  }

  const orderNum = o.shopifyOrderNumber || o.orderNumber || `#${o.id.slice(0, 5)}`;
  const customer = o.shippingName || o.customerEmail || 'Customer';
  return {
    id: o.id,
    orderNumber: orderNum,
    customer,
    initials: getInitials(customer),
    countryCode: o.shippingCountryCode || 'US',
    status: statusLabel,
    total: `$${Number(o.totalPrice || 0).toFixed(2)}`,
    action: actionLabel,
    rawOrder: o,
  };
}

export function exportOrdersToCsv(rows: DashboardRow[]): void {
  const csvContent =
    'data:text/csv;charset=utf-8,Order,Customer,Country,Status,Total\n' +
    rows.map((r) => `${r.orderNumber},"${r.customer}",${r.countryCode},${r.status},${r.total}`).join('\n');
  const link = document.createElement('a');
  link.href = encodeURI(csvContent);
  link.download = `dropship_orders_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
}
