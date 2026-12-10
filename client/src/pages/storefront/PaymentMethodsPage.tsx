import React from 'react';
import { NavLink } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { STORE_POLICY as P } from '../../config/storePolicy.js';
import { PaymentMethodIcons } from '../../components/storefront/PaymentMethodIcons.js';
import { securePaymentsLabel, PAYMENT_PROCESSOR_NAME } from '../../config/paymentMethods.js';
import { PolicyLayout, PolicySection, PolicyList } from '../../components/storefront/PolicyLayout.js';

export const PaymentMethodsPage: React.FC = () => (
  <PolicyLayout
    title="Payment Methods"
    intro="Which payment methods we accept, how your payment is handled, and why the options you see can differ from the list below."
  >
    <PolicySection heading="How your payment is handled">
      <p>
        Payments are processed on our payment provider&apos;s own secure hosted checkout page. Your
        card details are entered there, not on this site &mdash; {P.storeName} never sees or stores
        your full card number.
      </p>
      <p className="flex items-center gap-1.5 font-medium text-slate-700">
        <Lock className="w-3.5 h-3.5 shrink-0 text-primary-dark" aria-hidden="true" />
        {securePaymentsLabel}
      </p>
    </PolicySection>

    <PolicySection heading="What we accept">
      <p>Every method shown here is currently accepted:</p>
      <PaymentMethodIcons groupByCategory showLabel size="md" className="pt-1" />
    </PolicySection>

    <PolicySection heading="Why your options may differ">
      <PolicyList
        items={[
          <>
            The methods offered at checkout depend on your <strong>country, device and currency</strong>,
            and are decided by our payment provider rather than by this page.
          </>,
          <>
            <strong>Apple Pay</strong> and <strong>Google Pay</strong> only appear on devices and
            browsers that support them &mdash; for example Apple Pay on Safari on an Apple device.
          </>,
          <>
            All prices and totals on this store are charged in <strong>{P.currency}</strong>. If your
            card is in another currency, your bank sets the conversion rate and may add its own fee.
          </>,
          <>
            Your order total is always recalculated and shown to you before you pay. Nothing is
            charged until you confirm on the checkout page.
          </>,
        ]}
      />
    </PolicySection>

    <PolicySection heading="Problems with a payment">
      <p>
        If a payment is declined, it is your bank or the payment provider that declined it, and we
        receive no detail about why &mdash; your bank can tell you. Nothing is charged for a failed
        attempt, though a pending authorisation can take a few days to clear.
      </p>
      <p>
        For refunds and how long they take, see{' '}
        <NavLink to="/policies/refunds" className="font-semibold text-primary-dark hover:underline">
          Returns &amp; Refunds
        </NavLink>
        . For anything else,{' '}
        <NavLink to="/contact" className="font-semibold text-primary-dark hover:underline">
          contact us
        </NavLink>
        .
      </p>
    </PolicySection>

    {import.meta.env.DEV && !PAYMENT_PROCESSOR_NAME && (
      <p className="rounded-xl border border-dashed border-amber-400 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
        <strong>Dev-only notice.</strong> The payment provider is not named on this page yet, and the
        icons above are placeholders, because the payment integration is not built (DS-17). Before
        launch: replace the files in <code className="font-mono">public/payment-icons/</code>, set{' '}
        <code className="font-mono">PAYMENT_PROCESSOR_NAME</code> in{' '}
        <code className="font-mono">src/config/paymentMethods.ts</code>, and reconcile every{' '}
        <code className="font-mono">enabled</code> flag with the Stripe Dashboard.
      </p>
    )}
  </PolicyLayout>
);
