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
import { useCartDrawerFocusTrap } from './useCartDrawerFocusTrap.js';
import {
  CustomerShippingInfo, EMPTY_SHIPPING_INFO, FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE,
  loadSavedShippingInfo, validateShippingInfo, submitCustomerOrder, createStripeCheckoutSession, priceCartOnServer, PricedCart,
} from '../../utils/storeOrders.js';

export const CartDrawer: React.FC = () => {
  const { cart, isCartOpen, setIsCartOpen, updateQuantity, removeFromCart, subtotal, totalItems } = useCart();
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
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<{
    orderNumber: string; email: string; city: string; total: number;
  } | null>(null);
  const [syncedUserId, setSyncedUserId] = useState<string | null>(user?.id ?? null);
  // The server's own price for this cart. Null until it answers, or if it cannot be reached,
  // in which case the locally estimated figures are shown instead.
  const [serverCart, setServerCart] = useState<PricedCart | null>(null);
  const [pricedCartKey, setPricedCartKey] = useState('');
  const [pricingLoading, setPricingLoading] = useState(false);
  const [pricingError, setPricingError] = useState<string | null>(null);
  const [pricingAttempt, setPricingAttempt] = useState(0);
  const cartPricingKey = JSON.stringify(cart.map((item) => [item.id, item.sku, item.variantId, item.quantity]));
  const isServerPriceCurrent = Boolean(serverCart && pricedCartKey === cartPricingKey);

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

  // A checkout cannot be submitted until the server confirms the exact cart total.
  useEffect(() => {
    if (step !== 'checkout' || cart.length === 0) {
      setServerCart(null);
      setPricedCartKey('');
      setPricingError(null);
      setPricingLoading(false);
      return;
    }
    let cancelled = false;
    setPricingLoading(true);
    setPricingError(null);
    priceCartOnServer(cart)
      .then((priced) => {
        if (!priced || !Array.isArray(priced.lines) || !Number.isFinite(priced.total)) {
          throw new Error('The store returned an invalid price summary.');
        }
        if (!cancelled) {
          setServerCart(priced);
          setPricedCartKey(cartPricingKey);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setServerCart(null);
          setPricedCartKey('');
          setPricingError(err?.response?.data?.error || 'We could not verify current prices. Please try again.');
        }
      })
      .finally(() => { if (!cancelled) setPricingLoading(false); });
    return () => { cancelled = true; };
  }, [step, cart, cartPricingKey, pricingAttempt]);

  const handleClose = useCallback(() => {
    setIsCartOpen(false);
    setCreatedOrder(null);
    setFormError(null);
    if (createdOrder || cart.length === 0) {
      setStep('cart');
    }
  }, [setIsCartOpen, createdOrder, cart.length]);

  const panelRef = useRef<HTMLDivElement>(null);
  useCartDrawerFocusTrap(isCartOpen, handleClose, panelRef);


  if (!isCartOpen) return null;

  const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : STANDARD_SHIPPING_FEE;
  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  const handlePlaceOrder = async () => {
    if (cart.length === 0) return;
    if (!isServerPriceCurrent) {
      setFormError('Please wait until the latest product and shipping prices are verified.');
      return;
    }
    const validationError = validateShippingInfo(shipping);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    try {
      setIsCheckingOut(true);
      setFormError(null);
      // The server prices the cart and returns the authoritative total; the figures
      // shown in the drawer up to this point are an estimate.
      const pendingOrder = await submitCustomerOrder({ cart, shipping, customerId: user?.id ?? null });
      if (import.meta.env.DEV) {
        setIsCartOpen(false);
        navigate('/checkout/demo', { state: pendingOrder });
      } else {
        const checkoutUrl = await createStripeCheckoutSession(pendingOrder);
        window.location.assign(checkoutUrl);
      }
      return;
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
            <ShoppingBag className="w-5 h-5 text-[#0a6b61]" />
            <h3 className="font-bold text-sm uppercase tracking-wider text-slate-900">
              {createdOrder ? 'Order Confirmed' : step === 'checkout' ? 'Checkout' : `Cart (${totalItems})`}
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
          <div className="px-5 py-2.5 bg-[#f0faf9] border-b border-[#0E8478]/15 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <Truck className="w-3.5 h-3.5 text-[#0a6b61] shrink-0" />
              {remainingForFree === 0 ? (
                <span className="text-[#0a6b61] font-semibold">You&apos;ve unlocked FREE tracked shipping!</span>
              ) : (
                <span>Add <strong className="text-[#0a6b61]">{formatCurrency(remainingForFree)}</strong> more for FREE shipping</span>
              )}
            </div>
            <div className="w-full h-1.5 rounded-full bg-white border border-[#0E8478]/20 overflow-hidden">
              <div className="h-full bg-[#0E8478] transition-all duration-300" style={{ width: `${progressPct}%` }} />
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
                className="inline-flex items-center px-4 py-2 rounded-lg bg-[#0E8478] hover:bg-[#0a6b61] text-white text-xs font-semibold transition-colors"
              >
                Browse Shop
              </button>
            </div>
          ) : step === 'checkout' ? (
            <CheckoutForm shipping={shipping} cart={cart} onChange={setShipping} onSubmit={handlePlaceOrder} error={formError} pricedCart={isServerPriceCurrent ? serverCart : null} isPricing={pricingLoading} pricingError={pricingError} onRetryPricing={() => setPricingAttempt((value) => value + 1)} />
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
            subtotal={isServerPriceCurrent ? serverCart!.subtotal : subtotal}
            shippingFee={isServerPriceCurrent ? serverCart!.shipping : shippingFee}
            total={isServerPriceCurrent ? serverCart!.total : undefined}
            freeShippingThreshold={serverCart?.freeShippingThreshold}
            priceVerified={isServerPriceCurrent}
            isPricing={pricingLoading}
            isCheckingOut={isCheckingOut}
            step={step}
            onBack={() => { setStep('cart'); setFormError(null); }}
            onAction={step === 'cart' ? () => setStep('checkout') : handlePlaceOrder}
          />
        )}
      </div>
    </div>
  );
};
