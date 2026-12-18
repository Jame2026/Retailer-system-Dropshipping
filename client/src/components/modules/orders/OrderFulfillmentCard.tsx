import React, { useState } from 'react';
import { Card } from '../../common/Card.js';
import { Order } from '../../../types/order.types.js';
import { formatCurrency } from '../../../utils/formatCurrency.js';
import { getCarrierTrackingUrl } from '../../../utils/trackingUrl.js';
import { Check, Copy, DollarSign, ExternalLink, Truck } from 'lucide-react';

export interface OrderFulfillmentCardProps {
  order: Order;
}

export const OrderFulfillmentCard: React.FC<OrderFulfillmentCardProps> = ({ order }) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const tracking = order.fulfillments?.[0];
  const supplierCost = Number(order.supplierTotalCost || 0);
  const netProfit = order.supplierTotalCost != null ? Number(order.totalPrice) - supplierCost : null;

  const copyValue = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-primary-dark" /> Fulfillment &amp; Financials
        </h3>
        <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-primary-tint text-primary-dark">
          {order.financialStatus || 'paid'}
        </span>
      </div>

      <div className="space-y-2 text-xs">
        <div className="flex justify-between text-slate-600">
          <span>Subtotal</span>
          <span className="font-mono font-semibold text-slate-900">{formatCurrency(order.subtotalPrice, order.currency)}</span>
        </div>
        <div className="flex justify-between text-slate-600">
          <span>Shipping / Tax</span>
          <span className="font-mono text-slate-900">
            {formatCurrency(order.totalShipping, order.currency)} / {formatCurrency(order.totalTax, order.currency)}
          </span>
        </div>
        <div className="flex justify-between font-bold text-slate-900 pt-1 border-t border-slate-100">
          <span>Order Total</span>
          <span className="font-mono">{formatCurrency(order.totalPrice, order.currency)}</span>
        </div>
        {netProfit !== null && (
          <div className="flex justify-between text-xs font-bold text-primary-dark bg-primary-tint px-2.5 py-1.5 rounded-lg">
            <span>Est. Margin (vs Supplier {formatCurrency(supplierCost)})</span>
            <span className="font-mono">{netProfit >= 0 ? '+' : ''}{formatCurrency(netProfit)}</span>
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Supplier ({order.supplierType || 'CJ'})</span>
          {order.supplierOrderNumber || order.supplierOrderId ? (
            <button
              type="button"
              onClick={() => copyValue(order.supplierOrderNumber || order.supplierOrderId || '', 'cj')}
              className="inline-flex items-center gap-1 font-mono font-semibold text-slate-800 hover:text-primary-dark"
              title="Copy Supplier Order ID"
            >
              <span className="truncate max-w-[140px]">{order.supplierOrderNumber || order.supplierOrderId}</span>
              {copiedKey === 'cj' ? <Check className="w-3 h-3 text-primary-dark" /> : <Copy className="w-3 h-3 text-slate-400" />}
            </button>
          ) : (
            <span className="text-slate-400">Not dispatched yet</span>
          )}
        </div>

        {tracking?.trackingNumber && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 inline-flex items-center gap-1">
              <Truck className="w-3.5 h-3.5 text-primary-dark" /> {tracking.trackingCompany}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => copyValue(tracking.trackingNumber, 'trk')}
                className="inline-flex items-center gap-1 font-mono font-semibold text-primary-dark"
                title="Copy Tracking Number"
              >
                {tracking.trackingNumber}
                {copiedKey === 'trk' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3 text-slate-400" />}
              </button>
              <a
                href={tracking.trackingUrl || getCarrierTrackingUrl(tracking.trackingNumber, tracking.trackingCompany)}
                target="_blank"
                rel="noreferrer"
                className="text-primary-dark hover:underline"
                aria-label="Open carrier tracking"
              >
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
          <span>Retries: {order.retryCount}</span>
          <span className="font-mono truncate max-w-[140px]">Ext: {order.externalOrderId}</span>
        </div>
      </div>
    </Card>
  );
};
