import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotification } from '../../context/NotificationContext.js';
import { useStripeConfig } from '../../hooks/useStripeConfig.js';
import { apiClient } from '../../services/api.client.js';
import { useCartDrawerFocusTrap } from './useCartDrawerFocusTrap.js';
import { useCheckoutPayment } from './useCheckoutPayment.js';
import type { PaymentProcessStage } from './PaymentProgressPanel.js';
import { buildCartFingerprint } from '../../utils/checkoutFingerprint.js';
import {
  CustomerShippingInfo, EMPTY_SHIPPING_INFO, FREE_SHIPPING_THRESHOLD,
  PENDING_ORDER_STORAGE_KEY, STANDARD_SHIPPING_FEE, loadSavedShippingInfo,
  saveShippingInfo, validateShippingInfo, priceCartOnServer, submitCustomerOrder, PricedCart,
} from '../../utils/storeOrders.js';

const stagePause = (ms: number) =>
  import.meta.env.MODE === 'test' ? Promise.resolve() : new Promise<void>((r) => setTimeout(r, ms));

export function useCartDrawer() {
  const cartCtx = useCart();
  const { isAuthenticated, user } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();
  const [step, setStep] = useState<'cart' | 'checkout' | 'payment'>('cart');
  const [paymentMethod, setPaymentMethod] = useState<string | null>('card');
  const [shipping, setShipping] = useState<CustomerShippingInfo>(() => {
    const saved = loadSavedShippingInfo();
    if (user?.email && !saved.email) return { ...saved, name: saved.name || user.name || '', email: user.email };
    return saved;
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [isPaying, setIsPaying] = useState(false);
  const [paymentStage, setPaymentStage] = useState<PaymentProcessStage>('idle');
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<{ orderNumber: string; email: string; city: string; total: number } | null>(null);
  const [serverCart, setServerCart] = useState<PricedCart | null>(null);
  const [serverCartSignature, setServerCartSignature] = useState<string | null>(null);
  const [isPricingCart, setIsPricingCart] = useState(false);
  const [pricingError, setPricingError] = useState<string | null>(null);
  const pricingRequestId = useRef(0);
  const wasOpenRef = useRef(false);

  const { config: stripeConfig, loading: loadingPaymentConfig, reload: reloadPaymentConfig } = useStripeConfig(false);
  const stripeReady = Boolean(stripeConfig?.enabled && stripeConfig?.publishableKey);
  const demoReady = Boolean(!stripeReady && import.meta.env.DEV && stripeConfig?.demoEnabled);
  const paymentMode: 'stripe' | 'demo' | 'unavailable' = stripeReady ? 'stripe' : demoReady ? 'demo' : 'unavailable';

  useEffect(() => {
    if (cartCtx.isCartOpen && !wasOpenRef.current) void reloadPaymentConfig(true);
    wasOpenRef.current = cartCtx.isCartOpen;
  }, [cartCtx.isCartOpen, reloadPaymentConfig]);

  useEffect(() => {
    if (!isAuthenticated || !user?.email) return;
    setShipping((prev) => {
      const sameUserEmail = prev.email?.toLowerCase() === user.email.toLowerCase();
      return sameUserEmail ? { ...prev, name: prev.name || user.name || '', email: user.email }
        : { ...EMPTY_SHIPPING_INFO, name: user.name || '', email: user.email };
    });
  }, [isAuthenticated, user?.id, user?.email, user?.name]);

  const refreshCartPricing = useCallback(async () => {
    const requestId = ++pricingRequestId.current;
    const items = cartCtx.cart;
    if (!items.length) { setServerCart(null); setServerCartSignature(null); setPricingError(null); setIsPricingCart(false); return; }
    const cartSignature = buildCartFingerprint(items);
    setServerCart(null); setServerCartSignature(null); setIsPricingCart(true); setPricingError(null);
    try {
      const priced = await priceCartOnServer(items);
      if (requestId === pricingRequestId.current) { setServerCart(priced); setServerCartSignature(cartSignature); }
    } catch (error: any) {
      if (requestId === pricingRequestId.current) setPricingError(error?.response?.data?.error || error?.message || 'Unable to verify cart prices. Please retry.');
    } finally {
      if (requestId === pricingRequestId.current) setIsPricingCart(false);
    }
  }, [cartCtx.cart]);

  useEffect(() => {
    void refreshCartPricing();
    return () => { pricingRequestId.current += 1; };
  }, [refreshCartPricing]);

  const currentCartSignature = buildCartFingerprint(cartCtx.cart);
  const verifiedServerCart = serverCart && serverCartSignature === currentCartSignature ? serverCart : null;

  const payment = useCheckoutPayment({
    cart: cartCtx.cart, shipping, customerId: user?.id ?? null, pricedCart: verifiedServerCart,
    enabled: step === 'payment' && stripeReady && !!paymentMethod,
  });
  const resetPayment = payment.reset;

  const handleClose = useCallback(() => {
    cartCtx.setIsCartOpen(false);
    setFormError(null);
    if (createdOrder || cartCtx.cart.length === 0) {
      setCreatedOrder(null);
      setPaymentStatus(null);
      setPaymentStage('idle');
      resetPayment();
      setPaymentMethod('card');
      setStep('cart');
    }
  }, [cartCtx, createdOrder, resetPayment]);

  const panelRef = useRef<HTMLDivElement>(null);
  useCartDrawerFocusTrap(cartCtx.isCartOpen, handleClose, panelRef);

  const handleContinueToPayment = useCallback(() => {
    if (!cartCtx.cart.length || isPaying || payment.isPreparing) return;
    if (isPricingCart || !verifiedServerCart) { setFormError('Please wait while we verify your cart prices.'); return; }
    const validationError = validateShippingInfo(shipping);
    if (validationError) { setFormError(validationError); return; }
    if (!loadingPaymentConfig && paymentMode === 'unavailable') {
      setFormError('Online payments are not enabled yet. Configure Stripe keys in Admin → Payments.');
      return;
    }
    setFormError(null);
    saveShippingInfo(shipping);
    setPaymentMethod((prev) => prev || 'card');
    setStep('payment');
  }, [cartCtx.cart.length, isPaying, payment.isPreparing, isPricingCart, verifiedServerCart, shipping, loadingPaymentConfig, paymentMode]);

  const handlePaymentConfirmed = useCallback((
    _reference: string, status: string, orderOverride?: { orderNumber: string; total: number }
  ) => {
    const draft = orderOverride ?? payment.draft;
    if (!draft) return;
    setCreatedOrder({ orderNumber: draft.orderNumber, email: shipping.email.trim(), city: shipping.city.trim(), total: draft.total });
    setPaymentStatus(status);
    setPaymentStage('idle');
    setFormError(null);
    cartCtx.clearCart();
    try { localStorage.removeItem(PENDING_ORDER_STORAGE_KEY); } catch { /* Ignore storage errors */ }
    resetPayment();
    setPaymentMethod('card');
    setStep('cart');
    showToast(
      status === 'succeeded' ? 'success' : 'info',
      status === 'succeeded' ? 'Payment Received' : 'Payment Processing',
      status === 'succeeded' ? `Order ${draft.orderNumber} is paid and confirming.` : `Order ${draft.orderNumber} will confirm once the payment clears.`
    );
  }, [payment.draft, shipping.email, shipping.city, cartCtx, resetPayment, showToast]);

  const handleDemoPaymentSubmit = useCallback(async (outcome: 'success' | 'failed' | 'cancelled') => {
    if (!verifiedServerCart || isPaying) return;
    setIsPaying(true);
    setFormError(null);
    try {
      setPaymentStage('creating_order');
      const order = await submitCustomerOrder({ cart: cartCtx.cart, shipping, customerId: user?.id ?? null, pricedCart: verifiedServerCart });
      await stagePause(220);
      setPaymentStage('authorizing');
      const res = await apiClient.post(`/api/orders/${encodeURIComponent(order.orderId)}/demo-payment`, { email: order.email, outcome });
      const data = res.data?.data;
      if (data?.outcome !== outcome) throw new Error('Payment result could not be confirmed.');
      if (outcome === 'success') {
        await stagePause(220);
        setPaymentStage('confirming');
        await stagePause(220);
        handlePaymentConfirmed(order.orderNumber, 'succeeded', { orderNumber: order.orderNumber, total: order.total });
        return;
      }
      const msg = data.message || (outcome === 'failed' ? 'Test payment declined. You can retry with another card.' : 'Test payment cancelled.');
      setFormError(msg);
      showToast('info', outcome === 'failed' ? 'Payment Declined' : 'Payment Cancelled', msg);
    } catch (error: any) {
      const msg = error?.response?.data?.error || error?.message || 'Unable to process test payment.';
      const isAddressErr = error?.response?.status === 400 && /address/i.test(String(msg));
      setFormError(msg);
      if (isAddressErr) setStep('checkout');
      showToast('error', isAddressErr ? 'Shipping Address Issue' : 'Payment Failed', msg);
    } finally {
      setPaymentStage('idle');
      setIsPaying(false);
    }
  }, [verifiedServerCart, isPaying, cartCtx.cart, shipping, user?.id, handlePaymentConfirmed, showToast]);

  const handlePaymentError = useCallback((message: string) => {
    setFormError(message || null);
    if (message) showToast('error', 'Payment Failed', message);
  }, [showToast]);

  const subtotal = cartCtx.subtotal;
  const pricingSubtotal = verifiedServerCart?.subtotal ?? subtotal;
  const threshold = verifiedServerCart?.freeShippingThreshold ?? FREE_SHIPPING_THRESHOLD;
  const shippingFee = verifiedServerCart?.shipping ?? (subtotal >= threshold || subtotal === 0 ? 0 : STANDARD_SHIPPING_FEE);
  const remainingForFree = Math.max(0, threshold - pricingSubtotal);
  const progressPct = Math.min(100, Math.round((pricingSubtotal / threshold) * 100));
  const effectiveStage: PaymentProcessStage =
    paymentStage !== 'idle' ? paymentStage : paymentMode === 'stripe' && isPaying ? 'processing_stripe' : paymentMode === 'stripe' && payment.isPreparing ? 'creating_order' : 'idle';

  return {
    cart: cartCtx.cart, totalItems: cartCtx.totalItems, subtotal,
    isCartOpen: cartCtx.isCartOpen, updateQuantity: cartCtx.updateQuantity,
    removeFromCart: cartCtx.removeFromCart, isAuthenticated, user, navigate,
    step, setStep, paymentMethod, setPaymentMethod, shipping, setShipping,
    formError, setFormError, isCheckingOut: isPaying || payment.isPreparing,
    isPaying, setIsPaying, clientSecret: payment.clientSecret,
    isPreparingPayment: payment.isPreparing, paymentError: payment.error,
    paymentStatus, paymentStage: effectiveStage, createdOrder, paymentMode,
    loadingPaymentConfig, serverCart: verifiedServerCart, isPricingCart, pricingError,
    refreshCartPricing, shippingFee, remainingForFree, progressPct,
    handleClose, handleContinueToPayment, handlePaymentConfirmed,
    handleDemoPaymentSubmit, handlePaymentError, panelRef,
  };
}
