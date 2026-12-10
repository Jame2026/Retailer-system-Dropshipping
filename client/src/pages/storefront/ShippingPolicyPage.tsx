import React from 'react';
import { NavLink } from 'react-router-dom';
import { STORE_POLICY as P } from '../../config/storePolicy.js';
import { PolicyLayout, PolicySection, PolicyList } from '../../components/storefront/PolicyLayout.js';
import { formatCurrency } from '../../utils/formatCurrency.js';

export const ShippingPolicyPage: React.FC = () => (
  <PolicyLayout
    title="Shipping Policy"
    intro="What shipping costs, where we ship, how long delivery takes, and how to track your parcel."
  >
    <PolicySection heading="Shipping costs">
      <PolicyList
        items={[
          <>
            <strong>Free</strong> standard shipping on orders of{' '}
            {formatCurrency(P.freeShippingThreshold)} {P.currency} or more.
          </>,
          <>
            <strong>{formatCurrency(P.standardShippingFee)} {P.currency}</strong> flat rate on orders
            below {formatCurrency(P.freeShippingThreshold)}.
          </>,
          <>
            Your exact shipping cost and total are calculated and shown before you pay. All prices are
            in {P.currency}.
          </>,
        ]}
      />
    </PolicySection>

    <PolicySection heading="Processing time">
      <p>
        Orders are picked and packed in <strong>{P.processingTime}</strong>. Delivery estimates below
        start when the parcel is handed to the carrier, not when you place the order.
      </p>
      <p>
        Orders placed on a weekend or a public holiday begin processing on the next business day.
      </p>
    </PolicySection>

    <PolicySection heading={`Your ${P.changeWindowHours}-hour change window`}>
      <p>
        After successful payment, your order enters a <strong>{P.changeWindowHours}-hour hold</strong> before it is sent to our
        fulfilment partner. During that window you can cancel it yourself, or ask us to correct the
        shipping address, at no cost. Once the order has gone to the supplier it can no longer be
        changed, so please check your address at checkout.
      </p>
      <p>
        Cancel or review an order from{' '}
        <NavLink to="/user?tab=orders" className="text-[#0a6b61] font-semibold hover:underline">
          your orders page
        </NavLink>
        .
      </p>
    </PolicySection>

    <PolicySection heading="Delivery estimates">
      <p>
        These are typical transit times, not guarantees. Carrier delays, customs inspections and peak
        periods can all add time.
      </p>
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left">
            <tr>
              <th scope="col" className="px-3.5 py-2 font-semibold text-slate-700">Destination</th>
              <th scope="col" className="px-3.5 py-2 font-semibold text-slate-700">Estimated transit</th>
            </tr>
          </thead>
          <tbody>
            {P.deliveryEstimates.map((row) => (
              <tr key={row.region} className="border-t border-slate-200">
                <td className="px-3.5 py-2 text-slate-600">{row.region}</td>
                <td className="px-3.5 py-2 font-medium text-slate-900">{row.estimate}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PolicySection>

    <PolicySection heading="Where we ship">
      <p>We currently deliver to {P.shipsTo.length} countries:</p>
      <p className="text-slate-900 font-medium">{P.shipsTo.join(' Â· ')}</p>
      <p>
        If your country is not listed, we cannot ship there yet. Checkout will only accept an address
        in one of the countries above.
      </p>
    </PolicySection>

    <PolicySection heading="Tracking">
      <p>
        We email a tracking number as soon as the carrier scans your parcel, and it also appears on{' '}
        <NavLink to="/user?tab=orders" className="text-[#0a6b61] font-semibold hover:underline">
          your orders page
        </NavLink>
        . Tracking can take a few days to show its first movement â€” that is normal and does not mean
        the parcel is lost.
      </p>
    </PolicySection>

    <PolicySection heading="Customs, duties and taxes">
      <p>
        Items ship from our fulfilment partner's international warehouses. For deliveries outside the
        United States, import duties or taxes may be charged by your country on arrival. Those charges
        are set by your customs authority, are not included in the price you paid us, and are the
        recipient's responsibility.
      </p>
    </PolicySection>

    <PolicySection heading="Split deliveries">
      <p>
        An order with several items may arrive in more than one parcel, at different times, each with
        its own tracking number. You are not charged extra for this.
      </p>
    </PolicySection>

    <PolicySection heading="Lost, late or damaged parcels">
      <p>
        If tracking has not moved for 10 business days, or your parcel arrives damaged, email us at{' '}
        <a href={`mailto:${P.supportEmail}`} className="text-[#0a6b61] font-semibold hover:underline">
          {P.supportEmail}
        </a>{' '}
        with your order number and, for damage, a photo. We will replace or refund it â€” see our{' '}
        <NavLink to="/policies/refunds" className="text-[#0a6b61] font-semibold hover:underline">
          Returns &amp; Refunds policy
        </NavLink>
        .
      </p>
      <p>
        We cannot be held responsible for a parcel delivered to an incorrect address supplied at
        checkout, once the {P.changeWindowHours}-hour change window has closed.
      </p>
    </PolicySection>
  </PolicyLayout>
);
