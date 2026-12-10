import React from 'react';
import { CustomerShippingInfo, PricedCart } from '../../utils/storeOrders.js';
import { CartItem } from '../../context/CartContext.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { MapPin, Sparkles } from 'lucide-react';

export interface CheckoutFormProps {
  shipping: CustomerShippingInfo;
  cart: CartItem[];
  pricedCart?: PricedCart | null;
  onChange: (next: CustomerShippingInfo) => void;
  onSubmit?: () => void;
  /** Label for the screen-reader submit button. */
  submitLabel?: string;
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

const INPUT = 'w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 placeholder-slate-500 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-colors';
const LABEL = 'block text-xs font-semibold text-slate-600 mb-1';

export const CheckoutForm: React.FC<CheckoutFormProps> = ({ shipping, cart, pricedCart, onChange, onSubmit, error, submitLabel = 'Place Order' }) => {
  const set = (field: keyof CustomerShippingInfo, value: string) => onChange({ ...shipping, [field]: value });

  const fillDemo = () => onChange({
    name: 'Alex Morgan', email: 'alex.morgan@example.com', phone: '+1 555-0148',
    address1: '742 Evergreen Terrace', address2: 'Apt 4B', city: 'Austin', province: 'TX', zip: '78701', countryCode: 'US',
  });

  const itemCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const reviewLines = pricedCart?.lines ?? cart.map((item) => ({ sku: item.sku, variantId: item.variantId || null, title: item.title, quantity: item.quantity, lineTotal: item.price * item.quantity }));

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit?.();
  };

  return (
    <form id="store-checkout-form" onSubmit={handleFormSubmit} noValidate className="space-y-4">
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Order Review ({itemCount} {itemCount === 1 ? 'item' : 'items'})
        </p>
        <div className="max-h-24 overflow-y-auto space-y-1 pr-1">
          {reviewLines.map((item) => (
            <div key={`${item.sku}-${item.variantId || 'def'}`} className="flex items-center justify-between gap-2 text-xs text-slate-700">
              <span className="truncate">{item.quantity}× {item.title}</span>
              <span className="font-mono font-semibold text-slate-900 shrink-0">{formatCurrency(item.lineTotal)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <MapPin className="w-4 h-4 text-primary-dark" /> Shipping Details
        </div>
        {import.meta.env.DEV && (
          <button type="button" onClick={fillDemo} className="flex items-center gap-1 text-xs text-primary-dark hover:underline font-medium">
            <Sparkles className="w-3 h-3" /> Fill Sample
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
      )}

      <div className="space-y-2.5">
        <div>
          <label htmlFor="checkout-name" className={LABEL}>Full Name *</label>
          <input id="checkout-name" type="text" autoComplete="name" placeholder="Jane Doe" value={shipping.name} onChange={(e) => set('name', e.target.value)} className={INPUT} required />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="checkout-email" className={LABEL}>Email *</label>
            <input id="checkout-email" type="email" autoComplete="email" placeholder="you@example.com" value={shipping.email} onChange={(e) => set('email', e.target.value)} className={INPUT} required />
          </div>
          <div>
            <label htmlFor="checkout-phone" className={LABEL}>Phone</label>
            <input id="checkout-phone" type="tel" autoComplete="tel" placeholder="+1 555-0100" value={shipping.phone} onChange={(e) => set('phone', e.target.value)} className={INPUT} />
          </div>
        </div>
        <div>
          <label htmlFor="checkout-address1" className={LABEL}>Street Address *</label>
          <input id="checkout-address1" type="text" autoComplete="address-line1" placeholder="123 Main St" value={shipping.address1} onChange={(e) => set('address1', e.target.value)} className={INPUT} required />
        </div>
        <div>
          <label htmlFor="checkout-address2" className={LABEL}>Apt / Suite (optional)</label>
          <input id="checkout-address2" type="text" autoComplete="address-line2" placeholder="Apt 4B" value={shipping.address2 || ''} onChange={(e) => set('address2', e.target.value)} className={INPUT} />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="checkout-city" className={LABEL}>City *</label>
            <input id="checkout-city" type="text" autoComplete="address-level2" placeholder="Austin" value={shipping.city} onChange={(e) => set('city', e.target.value)} className={INPUT} required />
          </div>
          <div>
            <label htmlFor="checkout-province" className={LABEL}>State / Province *</label>
            <input id="checkout-province" type="text" autoComplete="address-level1" placeholder="TX" value={shipping.province} onChange={(e) => set('province', e.target.value)} className={INPUT} required />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="checkout-zip" className={LABEL}>ZIP / Postal Code *</label>
            <input id="checkout-zip" type="text" autoComplete="postal-code" placeholder="78701" value={shipping.zip} onChange={(e) => set('zip', e.target.value)} className={INPUT} required />
          </div>
          <div>
            <label htmlFor="checkout-country" className={LABEL}>Country</label>
            <select id="checkout-country" autoComplete="country" value={shipping.countryCode} onChange={(e) => set('countryCode', e.target.value)} className={INPUT}>
              {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-600 text-center">
        Your order is protected for 6 hours — cancel anytime before dispatch.
      </p>
      <button type="submit" className="sr-only">{submitLabel}</button>
    </form>
  );
};
