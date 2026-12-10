import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useCart } from '../../context/CartContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotification } from '../../context/NotificationContext.js';
import { X, ShoppingBag, Truck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { CartItemRow } from './CartItemRow.js';
import { CartFooter } from './CartFooter.js';
import { CheckoutForm } from './CheckoutForm.js';
import { CartConfirmedView } from './CartConfirmedView.js';
import { PaymentMethodSelector } from './PaymentMethodSelector.js';
import {
  CustomerShippingInfo, EMPTY_SHIPPING_INFO, FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE,
  loadSavedShippingInfo, validateShippingInfo, submitCustomerOrder, priceCartOnServer, PricedCart,
} from '../../utils/storeOrders.js';

export const CartDrawer: React.FC = () => {
  const { cart, isCartOpen, setIsCartOpen, updateQuantity, removeFromCart, clearCart, subtotal, totalItems } = useCart();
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
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<{
    orderNumber: string; email: string; city: string; total: number;
  } | null>(null);
  const [syncedUserId, setSyncedUserId] = useState<string | null>(user?.id ?? null);
  // The server's own price for this cart. Null until it answers, or if it cannot be reached,
  // in which case the locally estimated figures are shown instead.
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

  // Confirm the real total with the server as soon as the customer reaches checkout, so the
  // figures they approve are the ones that will be charged rather than a local estimate.
  useEffect(() => {
    if (step === 'cart' || cart.length === 0) {
      setServerCart(null);
      return;
    }
    let cancelled = false;
    priceCartOnServer(cart)
      .then((priced) => { if (!cancelled) setServerCart(priced); })
      .catch(() => { if (!cancelled) setServerCart(null); });
    return () => { cancelled = true; };
  }, [step, cart]);

  const handleClose = useCallback(() => {
    setIsCartOpen(false);
    setCreatedOrder(null);
    setFormError(null);
    if (createdOrder || cart.length === 0) {
      setStep('cart');
      setPaymentMethod(null);
    }
  }, [setIsCartOpen, createdOrder, cart.length]);

  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isCartOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // aria-modal tells a screen reader the rest of the page is inert, so focus has to
    // actually behave that way: move it in, keep Tab inside, and hand it back on close.
    const opener = document.activeElement as HTMLElement | null;
    const focusables = () =>
      Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ) ?? []
      ).filter((el) => el.offsetParent !== null);

    focusables()[0]?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey && (active === first || !panelRef.current?.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, [isCartOpen, handleClose]);

  if (!isCartOpen) return null;

  const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : STANDARD_SHIPPING_FEE;
  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  const handleContinueToPayment = () => {
    if (cart.length === 0) return;
    const validationError = validateShippingInfo(shipping);
    if (validationError) {
      setFormError(validationError);
      return;
    }
    setFormError(null);
    setStep('payment');
  };

  const handlePlaceOrder = async () => {
    if (cart.length === 0) return;
    const validationError = validateShippingInfo(shipping);
    if (validationError) {
      setStep('checkout');
      setFormError(validationError);
      return;
    }
    if (!paymentMethod) {
      setFormError('Please choose how you would like to pay.');
      return;
    }

    try {
      setIsCheckingOut(true);
      setFormError(null);
      // The server prices the cart and returns the authoritative total; the figures
      // shown in the drawer up to this point are an estimate.
      const { orderNumber, total } = await submitCustomerOrder({
        cart, shipping, customerId: user?.id ?? null,
      });
      setCreatedOrder({
        orderNumber,
        email: shipping.email.trim(),
        city: shipping.city.trim(),
        total,
      });
      clearCart();
      setStep('cart');
      showToast('success', 'Order Placed', `Order ${orderNumber} is awaiting payment.`);
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || 'Unable to submit order. Please try again.';
      setFormError(msg);
      showToast('error', 'Order Failed', msg);
    } finally {
      setIsCheckingOut(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping Cart">
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm animate-backdrop-in" onClick={handleClose} />

      <div
        ref={panelRef}
        className="relative w-full max-w-md bg-white text-slate-900 h-full shadow-2xl flex flex-col z-10 border-l border-slate-200 animate-drawer-in"
      >
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-[#F8FAFC]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-primary-dark" />
            <h3 className="font-bold text-sm uppercase tracking-wider text-slate-900">
              {createdOrder
                ? 'Order Confirmed'
                : step === 'payment'
                ? 'Payment'
                : step === 'checkout'
                ? 'Checkout'
                : `Cart (${totalItems})`}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close cart drawer"
            className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {cart.length > 0 && !createdOrder && (
          <div className="px-5 py-2.5 bg-primary-tint border-b border-primary/15 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <Truck className="w-3.5 h-3.5 text-primary-dark shrink-0" />
              {remainingForFree === 0 ? (
                <span className="text-primary-dark font-semibold">You&apos;ve unlocked FREE tracked shipping!</span>
              ) : (
                <span>Add <strong className="text-primary-dark">{formatCurrency(remainingForFree)}</strong> more for FREE shipping</span>
              )}
            </div>
            <div className="w-full h-1.5 rounded-full bg-white border border-primary/20 overflow-hidden">
              <div className="h-full bg-primary transition-all duration-300" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {createdOrder ? (
            <CartConfirmedView
              orderNumber={createdOrder.orderNumber}
              orderSummary={createdOrder}
              isAuthenticated={isAuthenticated}
              isAdmin={isAuthenticated && user?.role !== 'customer'}
              onTrackOrder={() => { handleClose(); navigate('/user?tab=orders'); }}
              onAdminOrders={() => { handleClose(); navigate('/admin/orders'); }}
              onContinue={handleClose}
            />
          ) : cart.length === 0 ? (
            <div className="py-20 text-center text-slate-600 space-y-3">
              <ShoppingBag className="w-12 h-12 mx-auto text-slate-300 stroke-[1.5]" />
              <p className="text-sm font-semibold text-slate-700">Your cart is empty</p>
              <p className="text-xs text-slate-500">Browse our catalog and add items to order.</p>
              <button
                type="button"
                onClick={() => { handleClose(); navigate('/shop'); }}
                className="inline-flex items-center px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold transition-colors"
              >
                Browse Shop
              </button>
            </div>
          ) : step === 'payment' ? (
            <PaymentMethodSelector
              value={paymentMethod}
              onChange={(id) => { setPaymentMethod(id); setFormError(null); }}
              error={formError}
            />
          ) : step === 'checkout' ? (
            <CheckoutForm
              shipping={shipping}
              cart={cart}
              onChange={setShipping}
              onSubmit={handleContinueToPayment}
              submitLabel="Continue to payment"
              error={formError}
            />
          ) : (
            cart.map((item) => (
              <CartItemRow
                key={`${item.id}-${item.variantId || 'default'}`}
                item={item}
                onUpdateQuantity={updateQuantity}
                onRemove={removeFromCart}
                onNavigate={handleClose}
              />
            ))
          )}
        </div>

        {cart.length > 0 && !createdOrder && (
          <CartFooter
            subtotal={serverCart?.subtotal ?? subtotal}
            shippingFee={serverCart?.shipping ?? shippingFee}
            isCheckingOut={isCheckingOut}
            step={step}
            onBack={() => { setStep(step === 'payment' ? 'checkout' : 'cart'); setFormError(null); }}
            onAction={
              step === 'cart'
                ? () => setStep('checkout')
                : step === 'checkout'
                ? handleContinueToPayment
                : handlePlaceOrder
            }
          />
        )}
      </div>
    </div>
  );
};
