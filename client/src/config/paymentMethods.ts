/**
 * Legacy payment-method metadata retained for possible future provider setup.
 * The active storefront does not render these methods or process real payments.
 * Local development uses the simulated checkout; production checkout is blocked
 * until a live provider has been approved, configured, and verified.
 */

export type PaymentCategory = 'cards' | 'wallets' | 'bnpl' | 'local';

export interface PaymentMethod {
  /** Matches Stripe's payment method type where one exists. */
  id: string;
  /** Accessible name, used for the `alt` text and the tooltip. */
  label: string;
  category: PaymentCategory;
  /** Local SVG under /public/payment-icons/ — never hot-link brand assets. */
  icon: string;
  /** Must match what is enabled in the Stripe Dashboard. */
  enabled: boolean;
}

export const paymentCategoryLabels: Record<PaymentCategory, string> = {
  cards: 'Credit & debit cards',
  wallets: 'Digital wallets',
  bnpl: 'Buy now, pay later',
  local: 'Local & bank payments',
};

/** Render order of the category groups. */
export const paymentCategoryOrder: PaymentCategory[] = ['cards', 'wallets', 'bnpl', 'local'];

export const paymentMethods: PaymentMethod[] = [
  // Cards — all of these reach Stripe as the single "card" payment method type.
  { id: 'visa', label: 'Visa', category: 'cards', icon: '/payment-icons/visa.svg', enabled: true },
  { id: 'mastercard', label: 'Mastercard', category: 'cards', icon: '/payment-icons/mastercard.svg', enabled: true },
  { id: 'amex', label: 'American Express', category: 'cards', icon: '/payment-icons/amex.svg', enabled: true },
  { id: 'discover', label: 'Discover', category: 'cards', icon: '/payment-icons/discover.svg', enabled: false },
  { id: 'jcb', label: 'JCB', category: 'cards', icon: '/payment-icons/jcb.svg', enabled: false },
  { id: 'unionpay', label: 'UnionPay', category: 'cards', icon: '/payment-icons/unionpay.svg', enabled: false },

  // Wallets — Apple Pay and Google Pay only appear on supported devices.
  { id: 'apple_pay', label: 'Apple Pay', category: 'wallets', icon: '/payment-icons/apple-pay.svg', enabled: true },
  { id: 'google_pay', label: 'Google Pay', category: 'wallets', icon: '/payment-icons/google-pay.svg', enabled: true },
  { id: 'link', label: 'Link', category: 'wallets', icon: '/payment-icons/link.svg', enabled: true },

  // Buy now, pay later
  { id: 'klarna', label: 'Klarna', category: 'bnpl', icon: '/payment-icons/klarna.svg', enabled: false },
  { id: 'afterpay_clearpay', label: 'Afterpay', category: 'bnpl', icon: '/payment-icons/afterpay.svg', enabled: false },

  // Local / bank
  { id: 'alipay', label: 'Alipay', category: 'local', icon: '/payment-icons/alipay.svg', enabled: false },
  { id: 'wechat_pay', label: 'WeChat Pay', category: 'local', icon: '/payment-icons/wechat-pay.svg', enabled: false },
];

export const enabledPaymentMethods = paymentMethods.filter((m) => m.enabled);

/** Cards and wallets only — for tight spaces like the cart. */
export const shortListPaymentMethods = enabledPaymentMethods.filter(
  (m) => m.category === 'cards' || m.category === 'wallets',
);

export function enabledMethodsByCategory(category: PaymentCategory): PaymentMethod[] {
  return enabledPaymentMethods.filter((m) => m.category === category);
}

/**
 * TODO(DS-17): naming Stripe is held back until the integration is actually
 * live. Once the verified webhook is in place, set this to 'Stripe' — the two
 * labels below and the Payment Methods page pick it up with no other edits.
 */
export const PAYMENT_PROCESSOR_NAME: string | null = null;

export const securePaymentsLabel = PAYMENT_PROCESSOR_NAME
  ? `Secure payments by ${PAYMENT_PROCESSOR_NAME}`
  : 'Secure payments';

export const secureCheckoutLabel = PAYMENT_PROCESSOR_NAME
  ? `Secure checkout with ${PAYMENT_PROCESSOR_NAME}`
  : 'Secure checkout';
