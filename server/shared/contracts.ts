/**
 * Contracts the API and the storefront both speak.
 *
 * Each of these was declared twice, once per package, field for field. Two copies of
 * one wire format drift silently: the server adds a field, the client's typecheck
 * stays green, and the mismatch surfaces at runtime. One definition means a change
 * here breaks whichever side has not caught up.
 *
 * They live under server/ because the server owns the wire format and because its
 * tsconfig sets `rootDir: "./"`, so a sibling folder at the repo root would change
 * the dist layout that the Dockerfile and docker-compose depend on. The client
 * imports them with `import type`, which is erased before bundling, so nothing from
 * this directory ever reaches the browser.
 *
 * Keep this file free of imports and of runtime values.
 */

/** A line in the shopping cart. */
export interface CartLine {
  id: string;
  sku: string;
  variantId?: string;
  variantName?: string;
  title: string;
  price: number;
  originalPrice?: number;
  image: string;
  quantity: number;
  category?: string;
}

/** A product the customer has bought before, offered for reorder. */
export interface PreviouslyOrderedProduct {
  id: string;
  sku: string;
  variantId?: string;
  variantName?: string;
  title: string;
  price: number;
  originalPrice?: number;
  image: string;
  category: string;
  lastOrderedAt: string;
  lastOrderNumber: string;
  timesOrdered: number;
  totalQuantity: number;
}

/** One selectable variant of a storefront product. */
export interface StorefrontProductVariant {
  vid: string;
  name: string;
  sku: string;
  price: number;
  image?: string;
  inventory?: number;
  color?: string;
  size?: string;
  attributes?: Record<string, string>;
}

/** An entry in the admin notification feed. */
export interface AdminNotification {
  id: string;
  type: 'order' | 'alert' | 'shipping' | 'sourcing';
  severity: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  link: string;
  createdAt: string;
  read: boolean;
}

/** The breakdown behind one calculated selling price. */
export interface PricingCalculationResult {
  sellingPrice: number;
  baseCost: number;
  shippingCost: number;
  multiplier: number;
  buffer: number;
  profitMarginUsd: number;
  marginPercent: number;
}

/** Operator-tunable settings, stored as key/value rows. */
export interface AppSettings {
  'auth.otpLength': number;
  'auth.otpStepSeconds': number;
  'auth.otpWindowSteps': number;
  'auth.otpSessionTtlMinutes': number;
  'auth.requireOtp': boolean;
  'rateLimit.api.windowSec': number;
  'rateLimit.api.max': number;
  'rateLimit.login.windowSec': number;
  'rateLimit.login.max': number;
  'rateLimit.otp.windowSec': number;
  'rateLimit.otp.max': number;
}

/** How the logo is styled (DS-57). 'auto' follows the European seasons by date. */
export type LogoSeasonMode = 'auto' | 'classic' | 'spring' | 'summer' | 'autumn' | 'winter';

export interface BrandSettings {
  logoSeason: LogoSeasonMode;
}
