import { prisma } from '../database/client.js';
import { catalogService, StorefrontProduct } from './catalog.service.js';
import { StorefrontProductVariant } from './catalog.helpers.js';
import { createHttpError } from './reorder.helpers.js';

/**
 * Server-side cart pricing (DS-13).
 *
 * The browser may only say *what* it wants and *how many*. Every price, the
 * subtotal, the shipping fee and the total are resolved here from the catalog
 * and the local SKU mappings, so a tampered request cannot change what an
 * order costs. A line the server cannot price is refused outright — there is
 * deliberately no fallback to a price supplied by the client.
 *
 * All arithmetic is in integer cents. Values are only converted back to a
 * decimal at the Prisma boundary, because the money columns are still `Float`
 * (see DS-36, which migrates them to integer cents).
 */

/** Free shipping at or above this subtotal. Server-owned; the client only displays it. */
export const FREE_SHIPPING_THRESHOLD_CENTS = 7_500;
/** Flat shipping fee below the free-shipping threshold. */
export const STANDARD_SHIPPING_FEE_CENTS = 499;
/** Guard rails on what one cart may contain. */
export const MAX_CART_LINES = 24;
export const MAX_LINE_QUANTITY = 20;

export interface CartLineInput {
  /** Catalog product id. Falls back to `sku` when absent. */
  productId?: string | null;
  sku: string;
  variantId?: string | null;
  quantity: number;
}

export interface PricedCartLine {
  productId: string;
  sku: string;
  variantId: string | null;
  variantName: string | null;
  title: string;
  image: string | null;
  quantity: number;
  /** Authoritative unit price in cents. */
  unitPriceCents: number;
  /** `unitPriceCents * quantity`. */
  lineTotalCents: number;
}

export interface PricedCart {
  currency: 'USD';
  lines: PricedCartLine[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  freeShippingThresholdCents: number;
}

export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

export function fromCents(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

/** Shipping is derived from the server-computed subtotal, never sent by the client. */
export function shippingForSubtotal(subtotalCents: number): number {
  if (subtotalCents <= 0) return 0;
  return subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : STANDARD_SHIPPING_FEE_CENTS;
}

function lookupKey(line: CartLineInput): string {
  return (line.productId || line.sku).trim();
}

/**
 * Resolve the unit price for one line, in cents.
 *
 * Order of authority: the exact catalog variant, then the catalog product, then
 * the local SKU mapping's calculated selling price. Returns null when none of
 * them knows this line, which makes the whole cart fail.
 */
function resolveUnitPriceCents(
  line: CartLineInput,
  product: StorefrontProduct | undefined,
  mappingPrice: number | undefined
): { cents: number; variant?: StorefrontProductVariant } | null {
  const variant = product?.variants?.find(
    (v) => (line.variantId && v.vid === line.variantId) || v.sku === line.sku
  );

  // A client that names a variant must name one this product actually has, or the
  // price it is quoted could belong to a different (cheaper) variant.
  if (line.variantId && product?.variants?.length && !variant) return null;

  const price = variant?.price ?? product?.price ?? mappingPrice;
  if (price === undefined || !Number.isFinite(price) || price <= 0) return null;

  return { cents: toCents(price), variant };
}

export class CartService {
  constructor(
    private readonly catalogLookup: (id: string) => Promise<StorefrontProduct | null> = (id) =>
      catalogService.getStorefrontProductById(id),
    private readonly db: { skuMapping: typeof prisma.skuMapping } = prisma
  ) {}

  /**
   * Price a cart from the server's own data. Throws a 400/422 `AppError` when a
   * line cannot be priced, so a checkout can never proceed on a guessed price.
   */
  async priceCart(input: { items: CartLineInput[] }): Promise<PricedCart> {
    const items = input.items ?? [];
    if (items.length === 0) throw createHttpError('Your cart is empty.', 400);
    if (items.length > MAX_CART_LINES) {
      throw createHttpError(`A cart may hold at most ${MAX_CART_LINES} different items.`, 400);
    }

    // Collapse duplicate lines so the same variant cannot be split to dodge the quantity cap.
    const merged = new Map<string, CartLineInput>();
    for (const raw of items) {
      const sku = String(raw.sku || '').trim();
      if (!sku) throw createHttpError('Every cart item needs a SKU.', 400);
      const quantity = Math.floor(Number(raw.quantity));
      if (!Number.isFinite(quantity) || quantity < 1) {
        throw createHttpError(`Invalid quantity for "${sku}".`, 400);
      }
      const key = `${lookupKey(raw)}::${raw.variantId || sku}`;
      const existing = merged.get(key);
      if (existing) existing.quantity += quantity;
      else merged.set(key, { ...raw, sku, quantity });
    }

    const lines = Array.from(merged.values());
    for (const line of lines) {
      if (line.quantity > MAX_LINE_QUANTITY) {
        throw createHttpError(
          `You can order at most ${MAX_LINE_QUANTITY} of "${line.sku}" at a time.`,
          400
        );
      }
    }

    // One catalog lookup per distinct product, and the SKU mappings as a fallback.
    const uniqueIds = Array.from(new Set(lines.map(lookupKey)));
    const [catalogResults, mappings] = await Promise.all([
      Promise.allSettled(uniqueIds.map((id) => this.catalogLookup(id))),
      this.db.skuMapping.findMany({
        where: { storeSku: { in: lines.map((l) => l.sku) }, isActive: true },
        select: { storeSku: true, calculatedSellingPrice: true },
      }),
    ]);

    const catalog = new Map<string, StorefrontProduct>();
    catalogResults.forEach((result, idx) => {
      if (result.status === 'fulfilled' && result.value) catalog.set(uniqueIds[idx], result.value);
    });
    const mappingPrices = new Map(mappings.map((m) => [m.storeSku, m.calculatedSellingPrice]));

    const priced: PricedCartLine[] = [];
    for (const line of lines) {
      const product = catalog.get(lookupKey(line));
      const resolved = resolveUnitPriceCents(line, product, mappingPrices.get(line.sku));
      if (!resolved) {
        throw createHttpError(
          `"${line.sku}" is no longer available. Remove it from your cart and try again.`,
          422
        );
      }

      const { variant } = resolved;
      priced.push({
        productId: product?.id || line.productId || line.sku,
        sku: variant?.sku || line.sku,
        variantId: variant?.vid || line.variantId || null,
        variantName: variant?.name || null,
        title: product?.title || line.sku,
        image: variant?.image || product?.image || null,
        quantity: line.quantity,
        unitPriceCents: resolved.cents,
        lineTotalCents: resolved.cents * line.quantity,
      });
    }

    const subtotalCents = priced.reduce((sum, l) => sum + l.lineTotalCents, 0);
    const shippingCents = shippingForSubtotal(subtotalCents);

    return {
      currency: 'USD',
      lines: priced,
      subtotalCents,
      shippingCents,
      totalCents: subtotalCents + shippingCents,
      freeShippingThresholdCents: FREE_SHIPPING_THRESHOLD_CENTS,
    };
  }
}

export const cartService = new CartService();
