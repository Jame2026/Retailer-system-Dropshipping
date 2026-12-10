import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotification } from '../../context/NotificationContext.js';
import { useCartDrawerFocusTrap } from './useCartDrawerFocusTrap.js';
import {
  CustomerShippingInfo, EMPTY_SHIPPING_INFO, FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE,
  loadSavedShippingInfo, validateShippingInfo, priceCartOnServer, PricedCart,
} from '../../utils/storeOrders.js';
import { useCheckoutPayment } from './useCheckoutPayment.js';

export function useCartDrawer() {
  const cartCtx = useCart();
  const { isAuthenticated, user } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();

  const [step, setStep] = useState<'cart' | 'checkout' | 'payment'>('cart');
  const [paymentMethod, setPaymentMethod] = useState<string | null>(null);
  const [shipping, setShipping] = useState<CustomerShippingInfo>(() => {
    const saved = loadSavedShippingInfo();
    if (user?.email && !saved.email) return { ...saved, name: saved.name || user.name || '', email: user.email };
    return saved;
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [isPaying, setIsPaying] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<{
    orderNumber: string; email: string; city: string; total: number;
  } | null>(null);
  const [syncedUserId, setSyncedUserId] = useState<string | null>(user?.id ?? null);
  const [serverCart, setServerCart] = useState<PricedCart | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !user?.email) {
      setSyncedUserId(null);
      return;
    }
    if (syncedUserId === user.id) return;
    setSyncedUserId(user.id);
    setShipping((prev) => {
      const sameUserEmail = prev.email?.toLowerCase() === user.email.toLowerCase();
      return sameUserEmail
        ? { ...prev, name: prev.name || user.name || '', email: user.email }
        : { ...EMPTY_SHIPPING_INFO, name: user.name || '', email: user.email };
    });
  }, [isAuthenticated, user?.id, user?.email, user?.name, syncedUserId]);

  useEffect(() => {
    if (step === 'cart' || cartCtx.cart.length === 0) {
      setServerCart(null);
      return;
    }
    let cancelled = false;
    priceCartOnServer(cartCtx.cart)
      .then((priced) => { if (!cancelled) setServerCart(priced); })
      .catch(() => { if (!cancelled) setServerCart(null); });
    return () => { cancelled = true; };
  }, [step, cartCtx.cart]);

  // Saves the order and opens a PaymentIntent as soon as a method is picked.
  const payment = useCheckoutPayment({
    cart: cartCtx.cart,
    shipping,
    customerId: user?.id ?? null,
    enabled: step === 'payment' && !!paymentMethod,
  });

  // Stable across renders; depending on the whole `payment` object would rebuild
  // handleClose every render and re-arm the drawer's focus trap on each keystroke.
  const resetPayment = payment.reset;

  const handleClose = useCallback(() => {
    cartCtx.setIsCartOpen(false);
    setCreatedOrder(null);
    setFormError(null);
    if (createdOrder || cartCtx.cart.length === 0) {
      setStep('cart');
      setPaymentMethod(null);
      setPaymentStatus(null);
      resetPayment();
    }
  }, [cartCtx, createdOrder, cartCtx.cart.length, resetPayment]);

  const panelRef = useRef<HTMLDivElement>(null);
  useCartDrawerFocusTrap(cartCtx.isCartOpen, handleClose, panelRef);

  const subtotal = cartCtx.subtotal;
  const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : STANDARD_SHIPPING_FEE;
  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  const handleContinueToPayment = () => {
    if (cartCtx.cart.length === 0) return;
    const validationError = validateShippingInfo(shipping);
    if (validationError) {
      setFormError(validationError);
      return;
    }
    setFormError(null);
    setStep('payment');
  };

  /** Stripe accepted the payment. The order is only *marked* paid by the webhook. */
  const handlePaymentConfirmed = (reference: string, status: string) => {
    const draft = payment.draft;
    if (!draft) return;

    setCreatedOrder({
      orderNumber: draft.orderNumber,
      email: shipping.email.trim(),
      city: shipping.city.trim(),
      total: draft.total,
    });
    setPaymentStatus(status);
    setFormError(null);
    cartCtx.clearCart();
    payment.reset();
    setPaymentMethod(null);
    setStep('cart');

    if (status === 'succeeded') {
      showToast('success', 'Payment Received', `Order ${draft.orderNumber} is paid and confirming.`);
    } else {
      showToast('info', 'Payment Processing', `Order ${draft.orderNumber} will confirm once the payment clears.`);
    }
  };

  const handlePaymentError = (message: string) => {
    setFormError(message || null);
    if (message) showToast('error', 'Payment Failed', message);
  };

  return {
    cart: cartCtx.cart,
    totalItems: cartCtx.totalItems,
    subtotal,
    isCartOpen: cartCtx.isCartOpen,
    setIsCartOpen: cartCtx.setIsCartOpen,
    updateQuantity: cartCtx.updateQuantity,
    removeFromCart: cartCtx.removeFromCart,
    isAuthenticated,
    user,
    navigate,
    step, setStep,
    paymentMethod, setPaymentMethod,
    shipping, setShipping,
    formError, setFormError,
    isCheckingOut: isPaying || payment.isPreparing,
    isPaying,
    setIsPaying,
    clientSecret: payment.clientSecret,
    isPreparingPayment: payment.isPreparing,
    paymentError: payment.error,
    paymentStatus,
    createdOrder,
    serverCart,
    shippingFee,
    remainingForFree,
    progressPct,
    handleClose,
    handleContinueToPayment,
    handlePaymentConfirmed,
    handlePaymentError,
    panelRef,
  };
}