import React, { useMemo } from 'react';
import { NavLink } from 'react-router-dom';
import { Truck, Clock, ExternalLink, XCircle, RotateCcw } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { getCarrierTrackingUrl } from '../../utils/trackingUrl.js';

export interface LiveOrderItem {
  externalProductId?: string | null;
  externalVariantId?: string;
  storeSku?: string;
  variantTitle?: string | null;
  title: string;
  quantity: number;
  price: number;
}

export interface LiveOrder {
  id: string;
  orderNumber: string;
  totalPrice: number;
  status: string;
  holdExpiresAt?: string;
  createdAt: string;
  shippingName: string;
  shippingCity: string;
  items: LiveOrderItem[];
  fulfillments: Array<{ trackingNumber: string; trackingUrl?: string; trackingCompany?: string }>;
}

const STATUS_STYLES: Record<string, string> = {
  PENDING_PAYMENT: 'bg-slate-100 text-slate-700 border-slate-300',
  PENDING_HOLD: 'bg-amber-50 text-amber-800 border-amber-200',
  HOLD_EXPIRED: 'bg-orange-50 text-orange-800 border-orange-200',
  PROCESSING: 'bg-primary-tint text-primary-dark border-primary/25',
  DISPATCHED_TO_SUPPLIER: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  SUPPLIER_PROCESSING: 'bg-sky-50 text-sky-800 border-sky-200',
  SHIPPED: 'bg-sky-50 text-sky-800 border-sky-200',
  DELIVERED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  CANCELLED: 'bg-slate-100 text-slate-700 border-slate-300',
  REFUNDED: 'bg-slate-100 text-slate-700 border-slate-300',
  FAILED_BILLING: 'bg-rose-50 text-rose-800 border-rose-200',
  MANUAL_REVIEW: 'bg-orange-50 text-orange-800 border-orange-200',
};

interface CustomerOrderCardProps {
  order: LiveOrder;
  cancellingId: string | null;
  reorderingKey: string | null;
  onRequestCancel: (target: { id: string; orderNumber: string }) => void;
  onReorderOrder: (order: LiveOrder) => void;
  onBuyAgainItem: (orderId: string, item: LiveOrderItem, idx: number) => void;
}

export const CustomerOrderCard: React.FC<CustomerOrderCardProps> = ({
  order, cancellingId, reorderingKey, onRequestCancel, onReorderOrder, onBuyAgainItem,
}) => {
  const tracking = order.fulfillments?.[0];
  const trackingHref = tracking ? (tracking.trackingUrl || getCarrierTrackingUrl(tracking.trackingNumber, tracking.trackingCompany)) : '';
  const statusClass = STATUS_STYLES[order.status] || 'bg-slate-50 text-slate-700 border-slate-200';
  const isOrderReordering = reorderingKey === `order:${order.id}`;

  const holdRemaining = useMemo(() => {
    if (order.status !== 'PENDING_HOLD' || !order.holdExpiresAt) return null;
    const ms = new Date(order.holdExpiresAt).getTime() - Date.now();
    if (ms <= 0) return 'Hold ending soon';
    const hrs = Math.floor(ms / 3_600_000);
    const mins = Math.floor((ms % 3_600_000) / 60_000);
    return hrs > 0 ? `${hrs}h ${mins}m left` : `${mins}m left`;
  }, [order.status, order.holdExpiresAt]);

  return (
    <div className="bg-white rounded-xl border border-slate-200 hover:border-slate-300 transition-colors p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono font-bold text-sm text-slate-900">{order.orderNumber}</span>
          <span className="text-xs text-slate-600 ml-2">{new Date(order.createdAt).toLocaleString()}</span>
        </div>
        <div className="flex items-center gap-2">
          {holdRemaining && (
            <span className="text-xs font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
              {holdRemaining}
            </span>
          )}
          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusClass}`}>
            {order.status.replace(/_/g, ' ')}
          </span>
        </div>
      </div>

      <div className="text-xs text-slate-600 space-y-2">
        {order.items.map((item, idx) => {
          const productSlug = item.externalProductId || item.storeSku;
          const itemKey = `item:${order.id}:${idx}`;
          const isItemBusy = reorderingKey === itemKey;
          return (
            <div key={idx} className="flex items-center justify-between gap-3 py-1">
              <div className="min-w-0 flex-1">
                {productSlug ? (
                  <NavLink to={`/shop/${encodeURIComponent(productSlug)}`} className="font-semibold text-slate-800 hover:text-primary-dark transition-colors">
                    {item.quantity}× {item.title}
                  </NavLink>
                ) : (
                  <span>{item.quantity}× {item.title}</span>
                )}
                {item.variantTitle && <span className="text-xs text-slate-600 ml-1.5">({item.variantTitle})</span>}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-slate-800">{formatCurrency(item.price * item.quantity)}</span>
                <button
                  type="button"
                  onClick={() => onBuyAgainItem(order.id, item, idx)}
                  disabled={isItemBusy || isOrderReordering}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-primary hover:border-primary hover:text-on-primary text-slate-700 text-xs font-semibold disabled:opacity-50 transition-colors"
                >
                  <RotateCcw className={`w-3 h-3 ${isItemBusy ? 'animate-spin' : ''}`} />
                  {isItemBusy ? 'Adding...' : 'Buy Again'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-500 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-primary-dark" />
          Ship to: {order.shippingName}{order.shippingCity ? ` (${order.shippingCity})` : ''}
        </span>
        <div className="flex items-center gap-3">
          {tracking && (
            <a href={trackingHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary-dark hover:underline font-mono font-semibold">
              <Truck className="w-3.5 h-3.5" /> {tracking.trackingNumber} <ExternalLink className="w-3 h-3" />
            </a>
          )}
          <span className="font-mono font-bold text-slate-900">{formatCurrency(order.totalPrice)}</span>
        </div>
      </div>

      <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onReorderOrder(order)}
          disabled={isOrderReordering}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold disabled:opacity-50 transition-colors"
        >
          <RotateCcw className={`w-3.5 h-3.5 ${isOrderReordering ? 'animate-spin' : ''}`} />
          {isOrderReordering ? 'Adding Items...' : 'Reorder Order'}
        </button>

        {order.status === 'PENDING_HOLD' && (
          <button
            type="button"
            onClick={() => onRequestCancel({ id: order.id, orderNumber: order.orderNumber })}
            disabled={cancellingId === order.id}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 disabled:opacity-50"
          >
            <XCircle className="w-3.5 h-3.5" />
            {cancellingId === order.id ? 'Cancelling...' : 'Cancel Order (6h protection)'}
          </button>
        )}
      </div>
    </div>
  );
};
