import React from 'react';
import { X, ShoppingBag, Truck } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { CartItemRow } from './CartItemRow.js';
import { PaymentMethodSelector } from './PaymentMethodSelector.js';
import { StripePaymentSection } from './StripePaymentSection.js';
import { CartFooter } from './CartFooter.js';
import { CheckoutForm } from './CheckoutForm.js';
import { CartConfirmedView } from './CartConfirmedView.js';
import { useCartDrawer } from './useCartDrawer.js';

/** The footer's Pay button submits the Stripe form, which lives further up the drawer. */
const PAYMENT_FORM_ID = 'store-payment-form';

export const CartDrawer: React.FC = () => {
  const d = useCartDrawer();
  const navigate = d.navigate;

  if (!d.isCartOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping Cart">
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm animate-backdrop-in" onClick={d.handleClose} />

      <div
        ref={d.panelRef}
        className="relative w-full max-w-md bg-white text-slate-900 h-full shadow-2xl flex flex-col z-10 border-l border-slate-200 animate-drawer-in"
      >
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-[#F8FAFC]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-primary-dark" />
            <h3 className="font-bold text-sm uppercase tracking-wider text-slate-900">
              {d.createdOrder
                ? 'Order Confirmed'
                : d.step === 'payment'
                ? 'Payment'
                : d.step === 'checkout'
                ? 'Checkout'
                : `Cart (${d.totalItems})`}
            </h3>
          </div>
          <button
            type="button"
            onClick={d.handleClose}
            aria-label="Close cart drawer"
            className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {d.cart.length > 0 && !d.createdOrder && (
          <div className="px-5 py-2.5 bg-primary-tint border-b border-primary/15 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <Truck className="w-3.5 h-3.5 text-primary-dark shrink-0" />
              {d.remainingForFree === 0 ? (
                <span className="text-primary-dark font-semibold">You&apos;ve unlocked FREE tracked shipping!</span>
              ) : (
                <span>Add <strong className="text-primary-dark">{formatCurrency(d.remainingForFree)}</strong> more for FREE shipping</span>
              )}
            </div>
            <div className="w-full h-1.5 rounded-full bg-white border border-primary/20 overflow-hidden">
              <div className="h-full bg-primary transition-all duration-300" style={{ width: `${d.progressPct}%` }} />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {d.createdOrder ? (
            <CartConfirmedView
              orderNumber={d.createdOrder.orderNumber}
              orderSummary={d.createdOrder}
              isAuthenticated={d.isAuthenticated}
              isAdmin={d.isAuthenticated && d.user?.role !== 'customer'}
              paymentStatus={d.paymentStatus}
              onTrackOrder={() => { d.handleClose(); navigate('/user?tab=orders'); }}
              onAdminOrders={() => { d.handleClose(); navigate('/admin/orders'); }}
              onContinue={d.handleClose}
            />
          ) : d.cart.length === 0 ? (
            <div className="py-20 text-center text-slate-600 space-y-3">
              <ShoppingBag className="w-12 h-12 mx-auto text-slate-300 stroke-[1.5]" />
              <p className="text-sm font-semibold text-slate-700">Your cart is empty</p>
              <p className="text-xs text-slate-500">Browse our catalog and add items to order.</p>
              <button
                type="button"
                onClick={() => { d.handleClose(); navigate('/shop'); }}
                className="inline-flex items-center px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold transition-colors"
              >
                Browse Shop
              </button>
            </div>
          ) : d.step === 'payment' ? (
            <div className="space-y-4">
              <PaymentMethodSelector
                value={d.paymentMethod}
                onChange={(id) => { d.setPaymentMethod(id); d.setFormError(null); }}
                error={d.paymentMethod ? null : d.formError}
              />

              {d.paymentMethod && (
                <StripePaymentSection
                  clientSecret={d.clientSecret}
                  isPreparing={d.isPreparingPayment}
                  preferredMethod={d.paymentMethod}
                  formId={PAYMENT_FORM_ID}
                  onBusyChange={d.setIsPaying}
                  onError={d.handlePaymentError}
                  onConfirmed={d.handlePaymentConfirmed}
                />
              )}

              {(d.paymentError || (d.paymentMethod && d.formError)) && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {d.paymentError || d.formError}
                </div>
              )}
            </div>
          ) : d.step === 'checkout' ? (
            <CheckoutForm
              shipping={d.shipping}
              cart={d.cart}
              onChange={d.setShipping}
              onSubmit={d.handleContinueToPayment}
              submitLabel="Continue to payment"
              error={d.formError}
            />
          ) : (
            d.cart.map((item) => (
              <CartItemRow
                key={`${item.id}-${item.variantId || 'default'}`}
                item={item}
                onUpdateQuantity={d.updateQuantity}
                onRemove={d.removeFromCart}
                onNavigate={d.handleClose}
              />
            ))
          )}
        </div>

        {d.cart.length > 0 && !d.createdOrder && (
          <CartFooter
            subtotal={d.serverCart?.subtotal ?? d.subtotal}
            shippingFee={d.serverCart?.shipping ?? d.shippingFee}
            isCheckingOut={d.isCheckingOut}
            step={d.step}
            onBack={() => { d.setStep(d.step === 'payment' ? 'checkout' : 'cart'); d.setFormError(null); }}
            onAction={
              d.step === 'cart'
                ? () => d.setStep('checkout')
                : d.step === 'checkout'
                ? d.handleContinueToPayment
                : undefined
            }
            submitFormId={d.step === 'payment' ? PAYMENT_FORM_ID : undefined}
            actionDisabled={d.step === 'payment' && (!d.paymentMethod || !d.clientSecret)}
          />
        )}
      </div>
    </div>
  );
};