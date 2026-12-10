import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ShieldCheck, Truck, PackageCheck } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE } from '../../utils/storeOrders.js';

export interface StoreProductInfoPanelsProps {
  description?: string;
}

type InfoTab = 'overview' | 'shipping' | 'protection';

export const StoreProductInfoPanels: React.FC<StoreProductInfoPanelsProps> = ({ description }) => {
  const [tab, setTab] = useState<InfoTab>('overview');
  const [expanded, setExpanded] = useState(false);

  const cleanDesc = description
    ? description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    : '';
  const isLong = cleanDesc.length > 260;

  return (
    <div className="space-y-3 pt-2">
      <div className="flex items-center gap-1 border-b border-slate-200">
        {([
          { id: 'overview', label: 'Details' },
          { id: 'shipping', label: 'Shipping' },
          { id: 'protection', label: '6h Protection' },
        ] as Array<{ id: InfoTab; label: string }>).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors ${
              tab === item.id
                ? 'border-primary text-primary-dark'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-1.5">
          {cleanDesc ? (
            <>
              <p className={`text-xs sm:text-sm text-slate-600 leading-relaxed ${!expanded && isLong ? 'line-clamp-4' : ''}`}>
                {cleanDesc}
              </p>
              {isLong && (
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary-dark hover:underline"
                >
                  {expanded ? <>Show less <ChevronUp className="w-3.5 h-3.5" /></> : <>Read full description <ChevronDown className="w-3.5 h-3.5" /></>}
                </button>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-500">Quality-verified direct marketplace product ready for fulfillment.</p>
          )}
        </div>
      )}

      {tab === 'shipping' && (
        <div className="text-xs text-slate-600 space-y-2">
          <p className="flex items-center gap-2 font-medium text-slate-800">
            <Truck className="w-4 h-4 text-primary-dark shrink-0" />
            Free tracked delivery on orders ${FREE_SHIPPING_THRESHOLD}+ (${formatCurrency(STANDARD_SHIPPING_FEE)} flat rate under ${FREE_SHIPPING_THRESHOLD})
          </p>
          <p className="flex items-center gap-2">
            <PackageCheck className="w-4 h-4 text-primary-dark shrink-0" />
            Estimated arrival: 7–15 business days with carrier tracking link once dispatched.
          </p>
        </div>
      )}

      {tab === 'protection' && (
        <div className="text-xs text-slate-600 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-primary-dark shrink-0 mt-0.5" />
          <p>
            Every order sits in a <strong>6-hour hold protection window</strong> before supplier dispatch so you can cancel from your Orders portal if you change your mind.
          </p>
        </div>
      )}
    </div>
  );
};
