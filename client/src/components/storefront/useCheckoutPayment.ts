import { useCallback, useEffect, useRef, useState } from 'react';
import { CartItem } from '../../context/CartContext.js';
import { CustomerShippingInfo, PricedCart, submitCustomerOrder } from '../../utils/storeOrders.js';
import { createOrderPaymentIntent } from '../../services/payment.api.js';

export interface PaymentDraft {
  orderId: string;
  orderNumber: string;
  total: number;
}

/**
 * Legacy Stripe-only order/payment hook. The active storefront uses the demo checkout flow instead.
 *
 * Reaching the payment step saves the order as PENDING_PAYMENT and asks the
 * server for a PaymentIntent. Both happen once per cart-and-address: going back
 * and returning resumes the same order, while editing the address abandons the
 * draft and starts a new one, because the stored total is what gets charged.
 */
export function useCheckoutPayment(args: {
  cart: CartItem[];
  shipping: CustomerShippingInfo;
  customerId: string | null;
  pricedCart: PricedCart | null;
  /** True once the customer is on the payment step and has chosen a method. */
  enabled: boolean;
}) {
  const { cart, shipping, customerId, pricedCart, enabled } = args;

  const [draft, setDraft] = useState<PaymentDraft | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // What the draft was built from. A change here means the draft is stale.
  const signature = JSON.stringify({
    shipping,
    items: cart.map((i) => [i.sku, i.variantId ?? '', i.quantity]),
  });

  // Guards against React StrictMode's double effect creating two orders.
  const requestedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || cart.length === 0 || !pricedCart) return;
    if (requestedFor.current === signature) return;
    requestedFor.current = signature;

    let cancelled = false;
    setIsPreparing(true);
    setError(null);

    (async () => {
      try {
        const order = await submitCustomerOrder({ cart, shipping, customerId, pricedCart });
        const intent = await createOrderPaymentIntent(order.orderId);
        if (cancelled) return;
        setDraft({ orderId: order.orderId, orderNumber: order.orderNumber, total: order.total });
        setClientSecret(intent.clientSecret);
      } catch (err: any) {
        if (cancelled) return;
        // Let the next attempt retry rather than sticking on a failed signature.
        requestedFor.current = null;
        setError(
          err?.response?.data?.error || err?.message || 'We could not start the payment. Please try again.'
        );
      } finally {
        if (!cancelled) setIsPreparing(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled, signature, cart, shipping, customerId, pricedCart]);

  const reset = useCallback(() => {
    requestedFor.current = null;
    setDraft(null);
    setClientSecret(null);
    setError(null);
    setIsPreparing(false);
  }, []);

  return { draft, clientSecret, isPreparing, error, setError, reset };
}
