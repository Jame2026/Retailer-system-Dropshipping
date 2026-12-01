import React, { useEffect, useState } from 'react';
import { useCart } from '../../context/CartContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotification } from '../../context/NotificationContext.js';
import { X, ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CartItemRow } from './CartItemRow.js';
import { CartFooter } from './CartFooter.js';
import { CheckoutForm } from './CheckoutForm.js';
import { CartConfirmedView } from './CartConfirmedView.js';
import {
  CustomerShippingInfo,
  loadSavedShippingInfo,
  validateShippingInfo,
  submitCustomerOrder,
} from '../../utils/storeOrders.js';

export const CartDrawer: React.FC = () => {
  const { cart, isCartOpen, setIsCartOpen, updateQuantity, removeFromCart, clearCart, subtotal, totalItems } = useCart();
  const { isAuthenticated, user } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();

  const [step, setStep] = useState<'cart' | 'checkout'>('cart');
  const [shipping, setShipping] = useState<CustomerShippingInfo>(() => {
    const saved = loadSavedShippingInfo();
    if (user?.email && !saved.email) return { ...saved, email: user.email };
    return saved;
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [createdOrderNumber, setCreatedOrderNumber] = useState<string | null>(null);
  const [syncedUserId, setSyncedUserId] = useState<string | null>(user?.id ?? null);

  useEffect(() => {
    if (!isAuthenticated || !user?.email) {
      setSyncedUserId(null);
      return;
    }
    if (syncedUserId === user.id) return;
    setSyncedUserId(user.id);
    setShipping((prev) => ({
      ...prev,
      name: prev.name || user.name || '',
      email: user.email,
    }));
  }, [isAuthenticated, user?.id, user?.email, user?.name, syncedUserId]);

  if (!isCartOpen) return null;

  const shippingFee = subtotal >= 75 || subtotal === 0 ? 0 : 4.99;

  const handlePlaceOrder = async () => {
    if (cart.length === 0) return;
    const validationError = validateShippingInfo(shipping);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    try {
      setIsCheckingOut(true);
      setFormError(null);
      const { orderNumber } = await submitCustomerOrder({
        cart,
        shipping,
        subtotal,
        shippingFee,
        totalItems,
        customerId: user?.id ?? null,
      });
      setCreatedOrderNumber(orderNumber);
      clearCart();
      setStep('cart');
      showToast('success', 'Order Confirmed!', `Order ${orderNumber} is placed and protected.`);
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || 'Unable to submit order. Please try again.';
      setFormError(msg);
      showToast('error', 'Order Failed', msg);
    } finally {
      setIsCheckingOut(false);
    }
  };

  const handleClose = () => {
    setIsCartOpen(false);
    setCreatedOrderNumber(null);
    setStep('cart');
    setFormError(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-zinc-950/45 backdrop-blur-xs animate-backdrop-in" onClick={handleClose} />

      <div className="relative w-full max-w-md bg-white text-zinc-900 h-full shadow-2xl flex flex-col z-10 border-l border-zinc-200 animate-drawer-in">
        <div className="p-5 border-b border-zinc-200 flex items-center justify-between bg-zinc-50">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-zinc-900" />
            <h3 className="font-bold text-base uppercase tracking-wider text-zinc-900">
              {createdOrderNumber ? 'Order Confirmed' : step === 'checkout' ? 'Checkout' : `Cart (${totalItems})`}
            </h3>
          </div>
          <button onClick={handleClose} className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-200 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {createdOrderNumber ? (
            <CartConfirmedView
              orderNumber={createdOrderNumber}
              isAdmin={isAuthenticated && user?.role !== 'customer'}
              onTrackOrder={() => { handleClose(); navigate('/user?tab=orders'); }}
              onAdminOrders={() => { handleClose(); navigate('/admin/orders'); }}
              onContinue={handleClose}
            />
          ) : cart.length === 0 ? (
            <div className="py-20 text-center text-slate-400 space-y-3">
              <ShoppingBag className="w-12 h-12 mx-auto text-slate-300 stroke-[1.5]" />
              <p className="text-sm font-semibold text-slate-600">Your cart is empty</p>
              <p className="text-xs text-slate-400">Browse our catalog and add items to order.</p>
              <button
                type="button"
                onClick={() => { handleClose(); navigate('/shop'); }}
                className="inline-flex items-center px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-500"
              >
                Browse Shop
              </button>
            </div>
          ) : step === 'checkout' ? (
            <CheckoutForm shipping={shipping} onChange={setShipping} error={formError} />
          ) : (
            cart.map((item) => (
              <CartItemRow
                key={`${item.id}-${item.variantId || 'default'}`}
                item={item}
                onUpdateQuantity={updateQuantity}
                onRemove={removeFromCart}
              />
            ))
          )}
        </div>

        {cart.length > 0 && !createdOrderNumber && (
          <CartFooter
            subtotal={subtotal}
            shippingFee={shippingFee}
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
