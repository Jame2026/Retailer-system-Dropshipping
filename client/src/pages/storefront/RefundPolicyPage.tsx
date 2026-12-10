import React from 'react';
import { NavLink } from 'react-router-dom';
import { STORE_POLICY as P } from '../../config/storePolicy.js';
import { PolicyLayout, PolicySection, PolicyList, PolicyValue } from '../../components/storefront/PolicyLayout.js';

export const RefundPolicyPage: React.FC = () => (
  <PolicyLayout
    title="Returns & Refunds Policy"
    intro={`You have ${P.returnWindowDays} days from delivery to request a return. This page explains how, what it costs, and when your money comes back.`}
  >
    <PolicySection heading={`Cancelling within ${P.changeWindowHours} hours â€” the simplest option`}>
      <p>
        After successful payment, your order enters a <strong>{P.changeWindowHours}-hour hold</strong> before it goes to our
        supplier. Cancel inside that window and you get a <strong>full refund</strong> with nothing to
        return and no fee. Cancel it yourself from{' '}
        <NavLink to="/user?tab=orders" className="text-primary-dark font-semibold hover:underline">
          your orders page
        </NavLink>
        .
      </p>
      <p>
        After the window closes the order is already with the supplier, so a cancellation becomes a
        return under the rules below.
      </p>
    </PolicySection>

    <PolicySection heading={`${P.returnWindowDays}-day return window`}>
      <p>
        You may request a return within <strong>{P.returnWindowDays} days of delivery</strong>. To be
        accepted, an item must be unused, in its original packaging, and in the condition it arrived
        in.
      </p>
      <p className="font-semibold text-slate-900">Do not ship anything back before contacting us.</p>
      <p>
        Our returns address depends on which warehouse your item came from, so we have to give it to
        you per order:{' '}
        <PolicyValue detail={P.returnsAddress} />. A parcel sent back without a return authorisation
        cannot be traced to your order and cannot be refunded.
      </p>
    </PolicySection>

    <PolicySection heading="How to start a return">
      <PolicyList
        items={[
          <>
            Email{' '}
            <a href={`mailto:${P.supportEmail}`} className="text-primary-dark font-semibold hover:underline">
              {P.supportEmail}
            </a>{' '}
            with your order number and what is wrong.
          </>,
          <>For a damaged, faulty or incorrect item, attach a photo. It usually saves a return trip entirely.</>,
          <>We reply within {P.firstReplyTarget} with a decision and, if a return is needed, the address and instructions.</>,
          <>Ship the item back with tracking, then send us the tracking number.</>,
        ]}
      />
    </PolicySection>

    <PolicySection heading="Who pays return shipping">
      <PolicyList
        items={[
          <>
            <strong>We pay</strong> â€” and you usually do not need to return anything â€” if the item
            arrived damaged, faulty, or is not what you ordered.
          </>,
          <>
            <strong>You pay</strong> the return postage if you changed your mind, ordered the wrong
            size or variant, or no longer want the item.
          </>,
          <>
            Original shipping charges are refunded only when the return is our fault.
          </>,
        ]}
      />
    </PolicySection>

    <PolicySection heading="When you get your money back">
      <p>
        Once we receive and inspect the item â€” or approve a photo claim without a return â€” we refund
        to your <strong>original payment method</strong>. It appears within{' '}
        <strong>{P.refundProcessingTime}</strong>, depending on your bank or card issuer. We do not
        refund to store credit unless you ask for it.
      </p>
      <p>
        Partial refunds are possible where only part of an order is returned, or an item comes back
        used or incomplete.
      </p>
    </PolicySection>

    <PolicySection heading="Items we cannot accept back">
      <PolicyList
        items={[
          'Items returned more than ' + P.returnWindowDays + ' days after delivery.',
          'Underwear, swimwear, pierced jewellery and other items that cannot be resold for hygiene reasons, once unsealed.',
          'Perishable goods, and personalised or made-to-order items.',
          'Items damaged by misuse, or returned without their original packaging.',
          'Parcels sent back without a return authorisation from us.',
        ]}
      />
      <p>
        These exclusions do not affect your statutory rights, which vary by country and always take
        precedence over this policy.
      </p>
    </PolicySection>

    <PolicySection heading="Parcels that never arrive">
      <p>
        If tracking has not moved for 10 business days, contact us and we will either replace the
        order or refund it in full. See the{' '}
        <NavLink to="/policies/shipping" className="text-primary-dark font-semibold hover:underline">
          Shipping policy
        </NavLink>{' '}
        for delivery estimates and tracking details.
      </p>
    </PolicySection>

    <PolicySection heading="Chargebacks">
      <p>
        If something has gone wrong, please email us first â€” we can almost always resolve it faster
        than a bank dispute, which can take your card issuer several weeks to settle.
      </p>
    </PolicySection>
  </PolicyLayout>
);
