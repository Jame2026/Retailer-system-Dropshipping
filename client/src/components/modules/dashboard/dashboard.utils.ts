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

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export function buildSimulatedOrderPayload() {
  const num = Math.floor(1000 + Math.random() * 9000);
  const names = ['Michael Scott', 'Jessica Davis', 'David Miller', 'Alex Smith', 'Emma Watson'];
  const randomName = names[Math.floor(Math.random() * names.length)];
  const totalPrice = (35 + Math.random() * 80).toFixed(2);
  return {
    num,
    payload: {
      id: Date.now().toString(),
      order_number: num,
      name: `#${num}`,
      created_at: new Date().toISOString(),
      financial_status: 'paid',
      currency: 'USD',
      total_price: totalPrice,
      subtotal_price: totalPrice,
      email: `${randomName.toLowerCase().replace(' ', '.')}@example.com`,
      shipping_address: {
        name: randomName,
        address1: '123 Market Street',
        city: 'San Francisco',
        province: 'California',
        province_code: 'CA',
        zip: '94105',
        country: 'United States',
        country_code: 'US',
      },
      line_items: [
        {
          id: Date.now() + 1,
          product_id: 'demo-prod-1',
          sku: 'CJ-SMART-WATCH-01',
          title: 'Smart Fitness Watch Pro',
          variant_id: 'demo-watch-variant-01',
          quantity: 1,
          price: totalPrice,
        },
      ],
    },
  };
}

export interface TrendBucketPoint {
  key: string;
  label: string;
  shortLabel: string;
  sales: number;
  count: number;
  x: number;
  y: number;
  val: number;
}

function localDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function buildOrderTrendPoints(
  source: Array<{ createdAt: string; totalPrice: number }>,
  rangeDays: 7 | 14,
  metric: 'sales' | 'count',
  chartType: 'line' | 'bar'
) {
  const days: Array<{ key: string; label: string; shortLabel: string; sales: number; count: number }> = [];
  const now = new Date();
  for (let i = rangeDays - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    days.push({
      key: localDateKey(d),
      label: i === 0 ? 'Today' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      shortLabel: i === 0 ? 'Today' : rangeDays === 7
        ? d.toLocaleDateString('en-US', { weekday: 'short' })
        : d.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' }),
      sales: 0,
      count: 0,
    });
  }
  const dayMap = new Map(days.map((b) => [b.key, b]));
  for (const item of source) {
    const dt = new Date(item.createdAt);
    if (Number.isNaN(dt.getTime())) continue;
    const bucket = dayMap.get(localDateKey(dt));
    if (bucket) {
      bucket.sales += Number(item.totalPrice || 0);
      bucket.count += 1;
    }
  }
  const values = days.map((b) => (metric === 'sales' ? b.sales : b.count));
  const maxVal = Math.max(metric === 'sales' ? 10 : 1, ...values);
  const stepX = days.length > 1 ? 300 / (days.length - 1) : 0;
  const points: TrendBucketPoint[] = days.map((b, i) => {
    const val = metric === 'sales' ? b.sales : b.count;
    const x = chartType === 'bar' ? 20 + (i + 0.5) * (300 / days.length) : 20 + i * stepX;
    const y = 104 - (val / maxVal) * 84;
    return { ...b, x, y, val };
  });
  const linePath = points
    .map((pt, i) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = points[i - 1];
      const cx = (prev.x + pt.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
    })
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x} 108 L ${points[0].x} 108 Z`;
  return {
    points,
    linePath,
    areaPath,
    hasData: values.some((v) => v > 0),
    windowTotalSales: days.reduce((s, b) => s + b.sales, 0),
    windowTotalOrders: days.reduce((s, b) => s + b.count, 0),
  };
}

export function exportOrdersToCsv(rows: DashboardRow[]): void {
  const lines = [
    'Order,Customer,Country,Status,Total',
    ...rows.map((r) => [r.orderNumber, r.customer, r.countryCode, r.status, r.total].map(csvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `dropship_orders_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
