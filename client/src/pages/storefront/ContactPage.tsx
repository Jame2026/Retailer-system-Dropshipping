import React from 'react';
import { NavLink } from 'react-router-dom';
import { Mail, Clock, MapPin, Phone, PackageSearch, RotateCcw } from 'lucide-react';
import { STORE_POLICY as P } from '../../config/storePolicy.js';
import { PolicyLayout, PolicySection, PolicyList, PolicyValue } from '../../components/storefront/PolicyLayout.js';

export const ContactPage: React.FC = () => (
  <PolicyLayout
    title="Contact Us"
    intro={`Email is the fastest way to reach a person here. We aim to reply within ${P.firstReplyTarget}.`}
  >
    <PolicySection heading="How to reach us">
      <dl className="grid sm:grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1">
          <dt className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Mail className="w-3.5 h-3.5 text-primary-dark" /> Email
          </dt>
          <dd>
            <a
              href={`mailto:${P.supportEmail}`}
              className="text-sm font-semibold text-primary-dark hover:underline break-all"
            >
              {P.supportEmail}
            </a>
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1">
          <dt className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Clock className="w-3.5 h-3.5 text-primary-dark" /> Support hours
          </dt>
          <dd className="text-sm text-slate-700">
            <PolicyValue detail={P.supportHours} />
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1">
          <dt className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Phone className="w-3.5 h-3.5 text-primary-dark" /> Phone
          </dt>
          <dd className="text-sm text-slate-700">
            <PolicyValue detail={P.supportPhone} />
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1">
          <dt className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <MapPin className="w-3.5 h-3.5 text-primary-dark" /> Registered address
          </dt>
          <dd className="text-sm text-slate-700">
            <PolicyValue detail={P.registeredAddress} />
          </dd>
        </div>
      </dl>
      <p className="text-xs text-slate-500">
        Please do not send returns to the registered address â€” ask us for the correct returns address
        first, or your parcel cannot be matched to your order.
      </p>
    </PolicySection>

    <PolicySection heading="Before you email: things you can do yourself">
      <div className="grid sm:grid-cols-2 gap-3">
        <NavLink
          to="/user?tab=orders"
          className="group rounded-xl border border-slate-200 bg-white p-3.5 hover:border-primary transition-colors"
        >
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 group-hover:text-primary-dark">
            <PackageSearch className="w-4 h-4 text-primary-dark" /> Track or cancel an order
          </p>
          <p className="text-xs text-slate-500 mt-1">
            See live status and tracking, and request a free cancellation within {P.changeWindowHours} hours after payment, before dispatch.
            ordering.
          </p>
        </NavLink>

        <NavLink
          to="/policies/refunds"
          className="group rounded-xl border border-slate-200 bg-white p-3.5 hover:border-primary transition-colors"
        >
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 group-hover:text-primary-dark">
            <RotateCcw className="w-4 h-4 text-primary-dark" /> Start a return
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {P.returnWindowDays} days from delivery. Read what qualifies before you ship anything
            back.
          </p>
        </NavLink>
      </div>
    </PolicySection>

    <PolicySection heading="What to include in your email">
      <p>Giving us these up front usually saves a round trip:</p>
      <PolicyList
        items={[
          'Your order number, if it is about an order.',
          'The email address you used at checkout.',
          'A photo, if an item arrived damaged, faulty or incorrect.',
          'What you would like us to do â€” replace it, refund it, or just explain.',
        ]}
      />
    </PolicySection>

    <PolicySection heading="Response times">
      <p>
        We answer in the order messages arrive, and aim for a first reply within{' '}
        <strong>{P.firstReplyTarget}</strong> during the hours above. Messages sent over a weekend or
        public holiday are picked up on the next business day.
      </p>
      <p>
        Please send one email per issue rather than following up repeatedly â€” a duplicate goes to the
        back of the queue and slows down your own answer.
      </p>
    </PolicySection>

    <PolicySection heading="Privacy and legal enquiries">
      <p>
        Data access or deletion requests, and anything about our{' '}
        <NavLink to="/policies/privacy" className="text-primary-dark font-semibold hover:underline">
          Privacy policy
        </NavLink>{' '}
        or{' '}
        <NavLink to="/policies/terms" className="text-primary-dark font-semibold hover:underline">
          Terms of Service
        </NavLink>
        , go to the same address â€” put "Privacy" or "Legal" in the subject line and it will be routed
        correctly.
      </p>
    </PolicySection>
  </PolicyLayout>
);
