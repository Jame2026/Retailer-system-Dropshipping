import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotification } from '../../context/NotificationContext.js';
import { useCartDrawerFocusTrap } from './useCartDrawerFocusTrap.js';
import { buildCartFingerprint } from '../../utils/checkoutFingerprint.js';
import {
  CustomerShippingInfo, EMPTY_SHIPPING_INFO, FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE,
  loadSavedShippingInfo, validateShippingInfo, priceCartOnServer, submitCustomerOrder, PricedCart,
} from '../../utils/storeOrders.js';

export function useCartDrawer() {
  const cartCtx = useCart();
  const { isAuthenticated, user } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();
  const [step, setStep] = useState<'cart' | 'checkout'>('cart');
  const [shipping, setShipping] = useState<CustomerShippingInfo>(() => {
    const saved = loadSavedShippingInfo();
    if (user?.email && !saved.email) return { ...saved, name: saved.name || user.name || '', email: user.email };
    return saved;
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [serverCart, setServerCart] = useState<PricedCart | null>(null);
  const [serverCartSignature, setServerCartSignature] = useState<string | null>(null);
  const [isPricingCart, setIsPricingCart] = useState(false);
  const [pricingError, setPricingError] = useState<string | null>(null);
  const pricingRequestId = useRef(0);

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

  const handleClose = useCallback(() => {
    cartCtx.setIsCartOpen(false);
    setFormError(null);
    if (cartCtx.cart.length === 0) setStep('cart');
  }, [cartCtx.setIsCartOpen, cartCtx.cart.length]);

  const panelRef = useRef<HTMLDivElement>(null);
  useCartDrawerFocusTrap(cartCtx.isCartOpen, handleClose, panelRef);

  const handleContinueToPayment = useCallback(async () => {
    if (!cartCtx.cart.length || isSubmittingOrder) return;
    if (!import.meta.env.DEV) { setFormError('Online payments are not enabled yet. Please contact the store before placing an order.'); return; }
    if (isPricingCart || !verifiedServerCart) { setFormError('Please wait while we verify your cart prices.'); return; }
    const validationError = validateShippingInfo(shipping);
    if (validationError) { setFormError(validationError); return; }
    setFormError(null);
    setIsSubmittingOrder(true);
    try {
      const order = await submitCustomerOrder({ cart: cartCtx.cart, shipping, customerId: user?.id ?? null, pricedCart: verifiedServerCart });
      cartCtx.setIsCartOpen(false);
      navigate('/checkout/demo', { state: order });
    } catch (error: any) {
      setFormError(error?.response?.data?.error || error?.message || 'We could not create your order. Please try again.');
      showToast('error', 'Checkout could not continue', 'Please review the message and try again.');
    } finally {
      setIsSubmittingOrder(false);
    }
  }, [cartCtx.cart, cartCtx.setIsCartOpen, isSubmittingOrder, isPricingCart, verifiedServerCart, shipping, user?.id, navigate, showToast]);

  const subtotal = cartCtx.subtotal;
  const pricingSubtotal = verifiedServerCart?.subtotal ?? subtotal;
  const threshold = verifiedServerCart?.freeShippingThreshold ?? FREE_SHIPPING_THRESHOLD;
  const shippingFee = verifiedServerCart?.shipping ?? (subtotal >= threshold || subtotal === 0 ? 0 : STANDARD_SHIPPING_FEE);
  const remainingForFree = Math.max(0, threshold - pricingSubtotal);
  const progressPct = Math.min(100, Math.round((pricingSubtotal / threshold) * 100));

  return {
    cart: cartCtx.cart, totalItems: cartCtx.totalItems, subtotal,
    isCartOpen: cartCtx.isCartOpen, updateQuantity: cartCtx.updateQuantity,
    removeFromCart: cartCtx.removeFromCart, isAuthenticated, user, navigate,
    step, setStep, shipping, setShipping, formError, setFormError,
    isCheckingOut: isSubmittingOrder, serverCart: verifiedServerCart, isPricingCart, pricingError,
    refreshCartPricing, shippingFee, remainingForFree, progressPct,
    handleClose, handleContinueToPayment, panelRef,
  };
}
