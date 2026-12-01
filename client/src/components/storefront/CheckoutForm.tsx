import React from 'react';
import { CustomerShippingInfo } from '../../utils/storeOrders.js';
import { MapPin, Sparkles } from 'lucide-react';

export interface CheckoutFormProps {
  shipping: CustomerShippingInfo;
  onChange: (next: CustomerShippingInfo) => void;
  error?: string | null;
}

const COUNTRIES = [
  { code: 'US', name: 'United States' }, { code: 'CA', name: 'Canada' },
  { code: 'GB', name: 'United Kingdom' }, { code: 'AU', name: 'Australia' },
  { code: 'DE', name: 'Germany' }, { code: 'FR', name: 'France' },
  { code: 'NL', name: 'Netherlands' }, { code: 'SE', name: 'Sweden' },
  { code: 'JP', name: 'Japan' }, { code: 'SG', name: 'Singapore' },
  { code: 'NZ', name: 'New Zealand' }, { code: 'IE', name: 'Ireland' },
  { code: 'CH', name: 'Switzerland' },
];

const INPUT = 'w-full px-3 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#0E8478] focus:ring-2 focus:ring-[#0E8478]/10 transition-colors';

export const CheckoutForm: React.FC<CheckoutFormProps> = ({ shipping, onChange, error }) => {
  const set = (field: keyof CustomerShippingInfo, value: string) => onChange({ ...shipping, [field]: value });

  const fillDemo = () => onChange({
    name: 'Alex Morgan', email: 'alex.morgan@example.com', phone: '+1 555-0148',
    address1: '742 Evergreen Terrace', city: 'Austin', province: 'TX', zip: '78701', countryCode: 'US',
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <MapPin className="w-4 h-4 text-[#0E8478]" /> Shipping Details
        </div>
        <button type="button" onClick={fillDemo} className="flex items-center gap-1 text-[11px] text-[#0E8478] hover:underline font-medium">
          <Sparkles className="w-3 h-3" /> Fill Sample
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>
      )}

      <div className="space-y-2">
        <input type="text" placeholder="Full Name *" value={shipping.name} onChange={(e) => set('name', e.target.value)} className={INPUT} required />
        <div className="grid grid-cols-2 gap-2">
          <input type="email" placeholder="Email *" value={shipping.email} onChange={(e) => set('email', e.target.value)} className={INPUT} required />
          <input type="tel" placeholder="Phone" value={shipping.phone} onChange={(e) => set('phone', e.target.value)} className={INPUT} />
        </div>
        <input type="text" placeholder="Street Address *" value={shipping.address1} onChange={(e) => set('address1', e.target.value)} className={INPUT} required />
        <div className="grid grid-cols-2 gap-2">
          <input type="text" placeholder="City *" value={shipping.city} onChange={(e) => set('city', e.target.value)} className={INPUT} required />
          <input type="text" placeholder="State / Province *" value={shipping.province} onChange={(e) => set('province', e.target.value)} className={INPUT} required />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input type="text" placeholder="ZIP Code *" value={shipping.zip} onChange={(e) => set('zip', e.target.value)} className={INPUT} required />
          <select value={shipping.countryCode} onChange={(e) => set('countryCode', e.target.value)} className={INPUT}>
            {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </div>
      </div>

      <p className="text-[11px] text-slate-400 text-center">
        Your order is protected for 6 hours — cancel anytime.
      </p>
    </div>
  );
};
