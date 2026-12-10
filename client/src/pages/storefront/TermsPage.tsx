import React from 'react';
import { NavLink } from 'react-router-dom';
import { STORE_POLICY as P } from '../../config/storePolicy.js';
import { PolicyLayout, PolicySection, PolicyList, PolicyValue } from '../../components/storefront/PolicyLayout.js';
import { formatCurrency } from '../../utils/formatCurrency.js';

export const TermsPage: React.FC = () => (
  <PolicyLayout
    title="Terms of Service"
    intro={`The agreement between you and ${P.storeName} when you browse this store or place an order.`}
  >
    <PolicySection heading="1. Who we are">
      <p>
        {P.storeName} is operated by <PolicyValue detail={P.legalEntity} />, registered at{' '}
        <PolicyValue detail={P.registeredAddress} />. In these terms, "we", "us" and "our" mean that
        business, and "you" means the person using the store.
      </p>
      <p>
        By placing an order you confirm you are at least 18 years old, or have permission from a
        parent or guardian, and that the details you give us are accurate.
      </p>
    </PolicySection>

    <PolicySection heading="2. Prices and product information">
      <PolicyList
        items={[
          <>All prices are in {P.currency} and exclude import duties and taxes charged on delivery.</>,
          <>
            Your order total is always calculated on our server from our own catalogue at the moment
            you check out. A price shown in your browser or saved in your cart earlier is an estimate
            until that calculation runs.
          </>,
          <>
            We try to show products accurately, but colours vary between screens and manufacturers
            occasionally change packaging or minor details.
          </>,
          <>
            If an item is listed at a clearly incorrect price, we may cancel the order and refund you
            in full rather than fulfil it. We will tell you if that happens.
          </>,
        ]}
      />
    </PolicySection>

    <PolicySection heading="3. Orders and acceptance">
      <p>
        Placing an order is an offer to buy, not a concluded contract. The contract is formed when we
        confirm your payment and accept the order. We may decline an order â€” and refund any payment
        taken â€” where an item is out of stock, we cannot ship to your address, your payment is not
        authorised, or we suspect fraud.
      </p>
      <p>
        After successful payment, your order enters a <strong>{P.changeWindowHours}-hour hold</strong> before dispatch so you can
        cancel or correct it. See the{' '}
        <NavLink to="/policies/shipping" className="text-primary-dark font-semibold hover:underline">
          Shipping policy
        </NavLink>
        .
      </p>
    </PolicySection>

    <PolicySection heading="4. Payment">
      {P.paymentProcessor ? (
        <>
          <p>Card payments are processed by <strong>{P.paymentProcessor}</strong>. We never see or store your full card number; it goes directly to the provider.</p>
          <p>We mark an order paid only after the provider confirms payment and we verify the amount and currency against your order.</p>
        </>
      ) : (
        <p>Live card payments are not currently enabled. During local development, the demo checkout records a simulated result only. It does not collect card details or move real money. A demo result is not a real payment receipt.</p>
      )}
    </PolicySection>

    <PolicySection heading="5. Shipping, title and risk">
      <p>
        Delivery times are estimates, not guarantees. Ownership and risk of loss pass to you on
        delivery. Shipping costs, destinations and delivery estimates are set out in the{' '}
        <NavLink to="/policies/shipping" className="text-primary-dark font-semibold hover:underline">
          Shipping policy
        </NavLink>
        , which forms part of these terms. Shipping is free on orders of{' '}
        {formatCurrency(P.freeShippingThreshold)} or more.
      </p>
    </PolicySection>

    <PolicySection heading="6. Returns and refunds">
      <p>
        Returns are governed by our{' '}
        <NavLink to="/policies/refunds" className="text-primary-dark font-semibold hover:underline">
          Returns &amp; Refunds policy
        </NavLink>
        , which also forms part of these terms. Nothing in these terms limits the statutory rights you
        have as a consumer where you live.
      </p>
    </PolicySection>

    <PolicySection heading="7. Your account">
      <p>
        You are responsible for keeping your password confidential and for activity under your
        account. Tell us promptly if you believe someone else has access to it. We may suspend an
        account used for fraud, abuse of our staff, or repeated unfounded chargebacks.
      </p>
    </PolicySection>

    <PolicySection heading="8. Acceptable use">
      <PolicyList
        items={[
          'Do not attempt to breach, scan or overload this store or its infrastructure.',
          'Do not scrape the catalogue, resell access, or place orders by automated means.',
          'Do not submit reviews or content that is unlawful, misleading or infringes someone elseâ€™s rights.',
        ]}
      />
    </PolicySection>

    <PolicySection heading="9. Intellectual property">
      <p>
        The store's name, design, text and layout belong to us or our licensors. Product images and
        descriptions may belong to their manufacturers or suppliers. You may not reuse any of it
        commercially without written permission.
      </p>
    </PolicySection>

    <PolicySection heading="10. Limitation of liability">
      <p>
        We are responsible for loss you suffer that is a foreseeable result of our breaking these
        terms or failing to use reasonable care. Where the law allows us to limit it, our total
        liability for any order is capped at the amount you paid for that order.
      </p>
      <p>
        We do not exclude or limit liability for death or personal injury caused by our negligence,
        for fraud, or for anything else that cannot lawfully be excluded.
      </p>
    </PolicySection>

    <PolicySection heading="11. Events outside our control">
      <p>
        We are not liable for delays caused by events beyond our reasonable control, including carrier
        failures, customs action, strikes, extreme weather or supplier closure. If such a delay is
        substantial you may cancel the order and we will refund it.
      </p>
    </PolicySection>

    <PolicySection heading="12. Changes to these terms">
      <p>
        We may update these terms. The version published when you place an order is the one that
        applies to it. The date at the top of this page shows when it last changed.
      </p>
    </PolicySection>

    <PolicySection heading="13. Governing law">
      <p>
        These terms are governed by the law of <PolicyValue detail={P.governingLaw} />, and its courts
        have non-exclusive jurisdiction over any dispute. If you live elsewhere, you keep the
        protection of any mandatory consumer law in your own country.
      </p>
    </PolicySection>

    <PolicySection heading="14. Contact">
      <p>
        Questions about these terms:{' '}
        <a href={`mailto:${P.supportEmail}`} className="text-primary-dark font-semibold hover:underline">
          {P.supportEmail}
        </a>
        .
      </p>
    </PolicySection>
  </PolicyLayout>
);
