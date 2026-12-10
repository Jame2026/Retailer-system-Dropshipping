import { FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE } from '../utils/storeOrders.js';

/**
 * Single source of truth for the store's published policies (DS-31).
 *
 * Payment providers may require shipping, refund, terms, privacy and contact pages before they
 * activates an account, and the figures on them have to match what the server
 * actually does — so the numbers here are imported from, or kept in step with,
 * the code that enforces them rather than retyped into prose.
 *
 * Anything the business owner alone can supply (legal entity, registered address,
 * governing law) is a PLACEHOLDER. Those render as a visibly unfilled marker and
 * are listed by `missingPolicyDetails()`, so nothing fake is ever published.
 */

/** Marks a value the store owner still has to fill in. */
export const PLACEHOLDER = (label: string) => `[${label}]` as const;

export interface PolicyDetail {
  value: string;
  isPlaceholder: boolean;
}

const filled = (value: string): PolicyDetail => ({ value, isPlaceholder: false });
const todo = (label: string): PolicyDetail => ({ value: PLACEHOLDER(label), isPlaceholder: true });

export const STORE_POLICY = {
  /** Date shown as "last updated" on every policy page. Bump when you edit the text. */
  lastUpdated: '9 December 2026',

  storeName: 'VOISEN Direct Store',
  supportEmail: 'support@voisen-store.com',

  /** Details only the business owner can provide. Fill these before going live. */
  legalEntity: todo('Registered business name'),
  registeredAddress: todo('Registered business address'),
  governingLaw: todo('Country / state whose law applies'),
  supportPhone: todo('Support phone number, optional'),
  returnsAddress: todo('Returns address — request it from support before shipping anything back'),

  /** Support hours, as shown on the contact page. */
  supportHours: filled('Monday to Friday, 9:00–17:00 (UTC)'),
  /** Target first-reply time. Keep this one honest — it is a promise. */
  firstReplyTarget: '1 business day',

  // ── Shipping, matching server/services/cart.service.ts ──
  currency: 'USD',
  freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
  standardShippingFee: STANDARD_SHIPPING_FEE,
  /** Time to pick, pack and hand the parcel to the carrier. */
  processingTime: '1–3 business days',
  /**
   * The window in which a customer can still change or cancel an order themselves,
   * before it is sent to the supplier. Mirrors HOLD_BUFFER_HOURS in
   * server/config/constants.ts — change both together.
   */
  changeWindowHours: 6,

  /** Typical transit once dispatched. Estimates, never guarantees. */
  deliveryEstimates: [
    { region: 'United States', estimate: '7–15 business days' },
    { region: 'Canada', estimate: '8–18 business days' },
    { region: 'United Kingdom & Ireland', estimate: '8–18 business days' },
    { region: 'Germany, France, Netherlands, Sweden, Switzerland', estimate: '8–18 business days' },
    { region: 'Australia & New Zealand', estimate: '8–18 business days' },
    { region: 'Japan & Singapore', estimate: '5–12 business days' },
  ],

  /** Must stay in step with the country list in components/storefront/CheckoutForm.tsx. */
  shipsTo: [
    'United States', 'Canada', 'United Kingdom', 'Australia', 'Germany', 'France',
    'Netherlands', 'Sweden', 'Japan', 'Singapore', 'New Zealand', 'Ireland', 'Switzerland',
  ],

  // ── Returns and refunds ──
  /** Days after delivery in which a return may be opened. */
  returnWindowDays: 30,
  /** How long a refund takes to appear once we approve it. */
  refundProcessingTime: '5–10 business days',

  // ── Processors and sub-processors the data actually reaches ──
  paymentProcessor: null,
  fulfilmentPartner: 'CJ Dropshipping',
} as const;

/**
 * The placeholder fields still unfilled. Shown as a dev-only warning on policy
 * pages so an incomplete policy is caught before launch instead of after.
 */
export function missingPolicyDetails(): string[] {
  return Object.entries(STORE_POLICY)
    .filter(([, v]) => typeof v === 'object' && v !== null && 'isPlaceholder' in v && v.isPlaceholder)
    .map(([key]) => key);
}

export const POLICY_PAGES = [
  { to: '/policies/shipping', label: 'Shipping' },
  { to: '/policies/refunds', label: 'Returns & Refunds' },
  { to: '/policies/payment-methods', label: 'Payment Methods' },
  { to: '/policies/terms', label: 'Terms of Service' },
  { to: '/policies/privacy', label: 'Privacy' },
  { to: '/contact', label: 'Contact' },
] as const;
