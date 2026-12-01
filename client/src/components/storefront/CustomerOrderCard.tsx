import React from 'react';
import { NavLink } from 'react-router-dom';
import { Truck, Clock, ExternalLink, XCircle, RotateCcw } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency.js';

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
  createdAt: string;
  shippingName: string;
  shippingCity: string;
  items: LiveOrderItem[];
  fulfillments: Array<{ trackingNumber: string; trackingUrl?: string }>;
}

const STATUS_STYLES: Record<string, string> = {
  PENDING_HOLD: 'bg-amber-50 text-amber-800 border-amber-200',
  PROCESSING: 'bg-blue-50 text-blue-800 border-blue-200',
  DISPATCHED_TO_SUPPLIER: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  SUPPLIER_PROCESSING: 'bg-purple-50 text-purple-800 border-purple-200',
  SHIPPED: 'bg-teal-50 text-teal-800 border-teal-200',
  DELIVERED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  CANCELLED: 'bg-rose-50 text-rose-800 border-rose-200',
  FAILED_BILLING: 'bg-red-50 text-red-800 border-red-200',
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
  order,
  cancellingId,
  reorderingKey,
  onRequestCancel,
  onReorderOrder,
  onBuyAgainItem,
}) => {
  const tracking = order.fulfillments?.[0];
  const statusClass =
    STATUS_STYLES[order.status] || 'bg-slate-50 text-slate-700 border-slate-200';
  const isOrderReordering = reorderingKey === `order:${order.id}`;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono font-black text-sm text-slate-900">
            {order.orderNumber}
          </span>
          <span className="text-xs text-slate-400 ml-2">
            {new Date(order.createdAt).toLocaleString()}
          </span>
        </div>
        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusClass}`}>
          {order.status.replace(/_/g, ' ')}
        </span>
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
                  <NavLink
                    to={`/shop/${encodeURIComponent(productSlug)}`}
                    className="font-semibold text-slate-800 hover:text-teal-700 transition-colors"
                  >
                    {item.quantity}× {item.title}
                  </NavLink>
                ) : (
                  <span>
                    {item.quantity}× {item.title}
                  </span>
                )}
                {item.variantTitle && (
                  <span className="text-[11px] text-slate-400 ml-1.5">
                    ({item.variantTitle})
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono">{formatCurrency(item.price * item.quantity)}</span>
                <button
                  type="button"
                  onClick={() => onBuyAgainItem(order.id, item, idx)}
                  disabled={Boolean(reorderingKey)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-zinc-200 bg-zinc-50 hover:bg-zinc-900 hover:text-white text-zinc-800 text-[11px] font-semibold disabled:opacity-50 transition-colors"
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
        <span className="text-slate-500 flex items-center gap-1">
          <Clock className="w-3.5 h-3.5 text-teal-600" />
          Ship to: {order.shippingName} ({order.shippingCity})
        </span>
        <div className="flex items-center gap-3">
          {tracking && (
            <span className="inline-flex items-center gap-1 text-teal-700 font-mono font-bold">
              <Truck className="w-3.5 h-3.5" /> {tracking.trackingNumber}
              {tracking.trackingUrl && (
                <a
                  href={tracking.trackingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline"
                >
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </span>
          )}
          <span className="font-mono font-black text-slate-900">
            {formatCurrency(order.totalPrice)}
          </span>
        </div>
      </div>

      <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onReorderOrder(order)}
          disabled={Boolean(reorderingKey)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold disabled:opacity-50 transition-colors"
        >
          <RotateCcw className={`w-3.5 h-3.5 ${isOrderReordering ? 'animate-spin' : ''}`} />
          {isOrderReordering ? 'Adding Items...' : 'Reorder Order'}
        </button>

        {order.status === 'PENDING_HOLD' && (
          <button
            type="button"
            onClick={() => onRequestCancel({ id: order.id, orderNumber: order.orderNumber })}
            disabled={cancellingId === order.id}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:text-rose-700 disabled:opacity-50"
          >
            <XCircle className="w-3.5 h-3.5" />
            {cancellingId === order.id ? 'Cancelling...' : 'Cancel Order (6h protection)'}
          </button>
        )}
      </div>
    </div>
  );
};
