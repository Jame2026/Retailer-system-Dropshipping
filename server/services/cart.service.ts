import { prisma } from '../database/client.js';
import { catalogService, StorefrontProduct } from './catalog.service.js';
import { StorefrontProductVariant } from './catalog.helpers.js';
import { createHttpError } from './reorder.helpers.js';

export const FREE_SHIPPING_THRESHOLD_CENTS = 7_500;
export const STANDARD_SHIPPING_FEE_CENTS = 499;
export const MAX_CART_LINES = 24;
export const MAX_LINE_QUANTITY = 20;

export interface CartLineInput {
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
  unitPriceCents: number;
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

export function shippingForSubtotal(subtotalCents: number): number {
  if (subtotalCents <= 0) return 0;
  return subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : STANDARD_SHIPPING_FEE_CENTS;
}

function lookupKey(line: CartLineInput): string {
  return (line.productId || line.sku).trim();
}

function parseCartLine(raw: CartLineInput): CartLineInput {
  const sku = String(raw.sku || '').trim();
  if (!sku) throw createHttpError('Every cart item needs a SKU.', 400);
  const quantity = Math.floor(Number(raw.quantity));
  if (!Number.isFinite(quantity) || quantity < 1) {
    throw createHttpError(`Invalid quantity for "${sku}".`, 400);
  }
  return { ...raw, sku, quantity };
}

function mergeCartLines(items: CartLineInput[]): CartLineInput[] {
  if (items.length === 0) throw createHttpError('Your cart is empty.', 400);
  if (items.length > MAX_CART_LINES) {
    throw createHttpError(`A cart may hold at most ${MAX_CART_LINES} different items.`, 400);
  }

  const merged = new Map<string, CartLineInput>();
  for (const raw of items) {
    const parsed = parseCartLine(raw);
    const key = `${lookupKey(parsed)}::${parsed.variantId || parsed.sku}`;
    const existing = merged.get(key);
    if (existing) existing.quantity += parsed.quantity;
    else merged.set(key, parsed);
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
  return lines;
}

function resolveUnitPriceCents(
  line: CartLineInput,
  product: StorefrontProduct | undefined,
  mappingPrice: number | undefined
): { cents: number; variant?: StorefrontProductVariant } | null {
  const variant = product?.variants?.find(
    (v) => (line.variantId && v.vid === line.variantId) || v.sku === line.sku
  );

  if (line.variantId && product?.variants?.length && !variant) return null;

  const price = variant?.price ?? product?.price ?? mappingPrice;
  if (price === undefined || !Number.isFinite(price) || price <= 0) return null;

  return { cents: toCents(price), variant };
}

function buildPricedLine(
  line: CartLineInput,
  product: StorefrontProduct | undefined,
  mappingPrice: number | undefined
): PricedCartLine {
  const resolved = resolveUnitPriceCents(line, product, mappingPrice);
  if (!resolved) {
    throw createHttpError(
      `"${line.sku}" is no longer available. Remove it from your cart and try again.`,
      422
    );
  }

  const { variant } = resolved;
  return {
    productId: product?.id || line.productId || line.sku,
    sku: variant?.sku || line.sku,
    variantId: variant?.vid || line.variantId || null,
    variantName: variant?.name || null,
    title: product?.title || line.sku,
    image: variant?.image || product?.image || null,
    quantity: line.quantity,
    unitPriceCents: resolved.cents,
    lineTotalCents: resolved.cents * line.quantity,
  };
}

export class CartService {
  constructor(
    private readonly catalogLookup: (id: string) => Promise<StorefrontProduct | null> = (id) =>
      catalogService.getStorefrontProductById(id),
    private readonly db: { skuMapping: typeof prisma.skuMapping } = prisma
  ) {}

  private async loadPricingSources(lines: CartLineInput[]) {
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

    return { catalog, mappingPrices };
  }

  async priceCart(input: { items: CartLineInput[] }): Promise<PricedCart> {
    const lines = mergeCartLines(input.items ?? []);
    const { catalog, mappingPrices } = await this.loadPricingSources(lines);
    const priced = lines.map((line) =>
      buildPricedLine(line, catalog.get(lookupKey(line)), mappingPrices.get(line.sku))
    );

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
