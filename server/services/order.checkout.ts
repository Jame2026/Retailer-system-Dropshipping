import { prisma } from '../database/client.js';
import { OrderStatus } from '@prisma/client';
import { CONSTANTS } from '../config/constants.js';
import { normalizeAddress } from '../utils/addressNormalizer.js';
import { logger } from '../utils/logger.js';
import { cartService, CartLineInput, PricedCart, fromCents } from './cart.service.js';
import { transitionOrder } from './order.stateMachine.js';
import { createHttpError } from './reorder.helpers.js';

/**
 * Storefront checkout (DS-14).
 *
 * A checkout accepts a shipping address and a list of SKUs with quantities, and
 * nothing else. The cart is priced on the server, and the order is created as
 * PENDING_PAYMENT — which is deliberately not a dispatchable status, so an
 * unpaid order can never be picked up by the hold-buffer worker and sent to CJ.
 *
 * `markOrderPaid` is the only way out of PENDING_PAYMENT, and it checks the
 * amount and currency first. DS-17's verified Stripe webhook will be its only
 * caller.
 */

export interface CheckoutShippingInput {
  name: string;
  email: string;
  phone?: string | null;
  address1: string;
  address2?: string | null;
  city: string;
  province: string;
  zip: string;
  countryCode: string;
}

export interface CheckoutInput {
  shipping: CheckoutShippingInput;
  items: CartLineInput[];
  customerId?: string | null;
}

/** How long the hold buffer runs once an order is paid. */
async function resolveHoldMinutes(): Promise<number> {
  const fallback = CONSTANTS.HOLD_BUFFER_HOURS * 60;
  try {
    const setting = await prisma.appSetting.findUnique({
      where: { key: 'orders.holdDurationMinutes' },
    });
    if (setting?.value) return Number(JSON.parse(setting.value)) || fallback;
  } catch {
    // Fall through to the default.
  }
  return fallback;
}

function newOrderNumber(): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const noise = Math.floor(Math.random() * 46_656)
    .toString(36)
    .toUpperCase()
    .padStart(3, '0');
  return `VS-${stamp}-${noise}`;
}

export async function createCheckoutOrder(
  input: CheckoutInput
): Promise<{ order: Awaited<ReturnType<typeof prisma.order.create>>; cart: PricedCart }> {
  const email = input.shipping.email.trim().toLowerCase();
  if (!email) throw createHttpError('An email address is required.', 400);

  // Prices, shipping and the total all come from here — never from the request.
  const cart = await cartService.priceCart({ items: input.items });

  const normalizedAddress = normalizeAddress({
    name: input.shipping.name,
    address1: input.shipping.address1,
    address2: input.shipping.address2 ?? undefined,
    city: input.shipping.city,
    province: input.shipping.province,
    province_code: input.shipping.province.trim().slice(0, 2).toUpperCase(),
    zip: input.shipping.zip,
    country: input.shipping.countryCode,
    country_code: input.shipping.countryCode,
    phone: input.shipping.phone ?? undefined,
  });

  if (!normalizedAddress.isValid) {
    throw createHttpError(
      `We could not use that address: ${normalizedAddress.validationErrors.join('; ')}`,
      400
    );
  }

  const orderNumber = newOrderNumber();
  const holdMinutes = await resolveHoldMinutes();

  const order = await prisma.order.create({
    data: {
      externalOrderId: `store:${orderNumber}`,
      orderNumber,
      orderCreatedAt: new Date(),
      customerEmail: email,
      customerPhone: input.shipping.phone?.trim() || normalizedAddress.phone,
      customerId: input.customerId || null,

      shippingName: normalizedAddress.name,
      shippingAddress1: normalizedAddress.address1,
      shippingAddress2: normalizedAddress.address2,
      shippingCity: normalizedAddress.city,
      shippingProvince: normalizedAddress.stateName,
      shippingProvinceCode: normalizedAddress.stateCode,
      shippingZip: normalizedAddress.zipCode,
      shippingCountry: normalizedAddress.country,
      shippingCountryCode: normalizedAddress.countryCode,

      currency: cart.currency,
      subtotalPrice: fromCents(cart.subtotalCents),
      totalShipping: fromCents(cart.shippingCents),
      totalPrice: fromCents(cart.totalCents),

      // Unpaid until a verified payment says otherwise.
      financialStatus: 'pending',
      status: OrderStatus.PENDING_PAYMENT,
      // Only meaningful once paid; markOrderPaid restamps it from the payment time.
      holdExpiresAt: new Date(Date.now() + holdMinutes * 60 * 1000),

      items: {
        create: cart.lines.map((line, idx) => ({
          externalLineItemId: `${orderNumber}-${idx + 1}`,
          externalProductId: line.productId,
          externalVariantId: line.variantId || line.sku,
          title: line.title,
          variantTitle: line.variantName,
          storeSku: line.sku,
          quantity: line.quantity,
          price: fromCents(line.unitPriceCents),
        })),
      },
    },
    include: { items: true },
  });

  logger.info(
    { orderId: order.id, orderNumber, totalCents: cart.totalCents, lines: cart.lines.length },
    'Created storefront order awaiting payment'
  );

  return { order, cart };
}

export interface PaymentConfirmation {
  /** Amount the processor actually captured, in cents. */
  amountCents: number;
  currency: string;
  /** Processor reference, for the audit trail. */
  reference?: string;
}

/**
 * The single gate that marks an order paid.
 *
 * Checks the captured amount and currency against the order before letting it
 * into the fulfilment pipeline, and restamps the hold buffer from the moment of
 * payment. An underpaid, overpaid or wrong-currency payment goes to
 * MANUAL_REVIEW instead of shipping.
 */
export async function markOrderPaid(orderId: string, payment: PaymentConfirmation) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw createHttpError('Order not found', 404);

  if (order.status !== OrderStatus.PENDING_PAYMENT) {
    // A duplicate webhook for an order already moved on is not an error.
    logger.info(
      { orderId, status: order.status },
      'markOrderPaid ignored: order is not awaiting payment'
    );
    return { ok: false as const, reason: 'not_awaiting_payment' as const, order };
  }

  const expectedCents = Math.round(order.totalPrice * 100);
  const currencyMatches = payment.currency.toUpperCase() === order.currency.toUpperCase();
  const amountMatches = payment.amountCents === expectedCents;

  if (!currencyMatches || !amountMatches) {
    logger.error(
      {
        orderId,
        expectedCents,
        paidCents: payment.amountCents,
        expectedCurrency: order.currency,
        paidCurrency: payment.currency,
      },
      'Payment does not match the order — flagging for manual review'
    );
    await transitionOrder(orderId, OrderStatus.MANUAL_REVIEW, {
      from: [OrderStatus.PENDING_PAYMENT],
      data: {
        paidAmountCents: payment.amountCents,
        paidAt: new Date(),
        financialStatus: 'mismatch',
        manualReviewNotes: `Payment mismatch: expected ${expectedCents} ${order.currency}, received ${payment.amountCents} ${payment.currency}`,
      },
    });
    return { ok: false as const, reason: 'amount_mismatch' as const, order };
  }

  const paidAt = new Date();
  const holdMinutes = await resolveHoldMinutes();
  const result = await transitionOrder(orderId, OrderStatus.PENDING_HOLD, {
    from: [OrderStatus.PENDING_PAYMENT],
    data: {
      financialStatus: 'paid',
      paidAmountCents: payment.amountCents,
      paidAt,
      holdExpiresAt: new Date(paidAt.getTime() + holdMinutes * 60 * 1000),
    },
  });

  if (!result.ok) {
    // Another caller won the race; whatever it did stands.
    return { ok: false as const, reason: 'race_lost' as const, order: result.order };
  }

  logger.info(
    { orderId, paidCents: payment.amountCents, reference: payment.reference },
    'Order paid — released into the hold buffer'
  );
  return { ok: true as const, order: result.order };
}
