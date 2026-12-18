import React from 'react';
import { NavLink } from 'react-router-dom';
import { STORE_POLICY as P } from '../../config/storePolicy.js';
import { PolicyLayout, PolicySection, PolicyList, PolicyValue } from '../../components/storefront/PolicyLayout.js';

export const PrivacyPage: React.FC = () => (
  <PolicyLayout
    title="Privacy Policy"
    intro="What personal data we collect, why we need it, who else sees it, and the control you have over it."
  >
    <PolicySection heading="Who controls your data">
      <p>
        The data controller for {P.storeName} is <PolicyValue detail={P.legalEntity} />, at{' '}
        <PolicyValue detail={P.registeredAddress} />. For any privacy question or request, email{' '}
        <a href={`mailto:${P.supportEmail}`} className="text-primary-dark font-semibold hover:underline">
          {P.supportEmail}
        </a>
        .
      </p>
    </PolicySection>

    <PolicySection heading="What we collect, and why">
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left">
            <tr>
              <th scope="col" className="px-3.5 py-2 font-semibold text-slate-700">Data</th>
              <th scope="col" className="px-3.5 py-2 font-semibold text-slate-700">Why we need it</th>
              <th scope="col" className="px-3.5 py-2 font-semibold text-slate-700">Lawful basis</th>
            </tr>
          </thead>
          <tbody className="text-slate-600">
            {[
              ['Name, email, phone', 'To confirm your order, send tracking, and answer support requests', 'Performance of our contract with you'],
              ['Shipping address', 'To deliver your order — we pass it to our fulfilment partner', 'Performance of our contract'],
              ['Order history and totals', 'To process orders, handle returns, and keep tax and accounting records', 'Contract and legal obligation'],
              ['Account email and password', 'To let you sign in and see your orders. Passwords are stored only as a bcrypt hash — we cannot read them', 'Contract'],
              ['Saved items and reviews', 'To show your saved products and publish reviews you choose to write', 'Our legitimate interest in running the store'],
              ['Newsletter email (only if you subscribe)', 'To send occasional emails about new trending products and Journal posts. We also record when you subscribed, as proof of your consent', 'Your consent, which you can withdraw at any time'],
              ['Payment confirmation', P.paymentProcessor ? `What ${P.paymentProcessor} tells us: the amount, currency and card last four digits. Never your full card number` : 'No live payment provider is connected. Local demo payment results do not include card details or real payment information.', 'Contract'],
            ].map(([what, why, basis]) => (
              <tr key={what} className="border-t border-slate-200 align-top">
                <td className="px-3.5 py-2 font-medium text-slate-900">{what}</td>
                <td className="px-3.5 py-2">{why}</td>
                <td className="px-3.5 py-2">{basis}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        We do not ask for, and have no use for, your date of birth, government ID or any special
        category data. Please do not send it to us.
      </p>
    </PolicySection>

    <PolicySection heading="Who else sees it">
      <PolicyList
        items={[
          <>
            <strong>{P.fulfilmentPartner}</strong>, our fulfilment partner — receives the recipient's
            name, shipping address and phone number so it can ship your order. It does not receive
            your account password or payment details.
          </>,
          <>
            {P.paymentProcessor
              ? <><strong>{P.paymentProcessor}</strong> receives payment details directly from your browser and handles the card transaction. Its privacy notice governs that processing.</>
              : 'No live payment provider currently receives card details. Local demo payment results are recorded without card data or real payment information.'}
          </>,
          <>
            <strong>Google</strong> — only if you choose "Sign in with Google", in which case we
            receive your name, email address and profile picture from Google to create your account.
          </>,
          <>
            <strong>Carriers</strong> — the postal or courier service handling your parcel receives
            the delivery address.
          </>,
        ]}
      />
      <p className="font-semibold text-slate-900">
        We do not sell your personal data, and we do not share it for advertising.
      </p>
    </PolicySection>

    <PolicySection heading="International transfers">
      <p>
        Our fulfilment partner operates warehouses outside your country, so your delivery details are
        transferred internationally in order to ship your order. Where that transfer leaves the UK or
        EEA, it is made on the basis that it is necessary to perform our contract with you.
      </p>
    </PolicySection>

    <PolicySection heading="Cookies and browser storage">
      <p>
        This store sets <strong>no advertising or analytics cookies</strong>, and embeds no
        third-party tracking scripts. What we do keep is stored by your own browser, for the store to
        function:
      </p>
      <PolicyList
        items={[
          'Your sign-in token and a cached copy of your profile, so you stay logged in.',
          'Your cart contents, so they survive a page reload.',
          'The shipping address you last used, to save you retyping it.',
          'Your login email, only if you tick "remember me".',
        ]}
      />
      <p>
        Clearing your browser's site data for this store removes all of it, and signs you out. None of
        it is readable by another website.
      </p>
    </PolicySection>

    <PolicySection heading="How long we keep it">
      <PolicyList
        items={[
          'Order records: for as long as tax and accounting law requires, typically six to seven years.',
          'Account data: until you ask us to delete your account.',
          'Support emails: up to two years after the conversation ends.',
          `Newsletter email: until you unsubscribe. Email ${P.supportEmail} with the subject "Unsubscribe" and we delete it from the list.`,
        ]}
      />
    </PolicySection>

    <PolicySection heading="Security">
      <p>
        Passwords are hashed with bcrypt and never stored in readable form. Staff accounts require
        two-factor authentication. Access to the admin system is role-restricted and rate-limited, and
        {P.paymentProcessor ? `Payment pages are handled by ${P.paymentProcessor} rather than by us.` : 'Live payment processing is not enabled; local demo checkout does not collect card details.'} No system is perfectly
        secure, but we will tell you and the relevant regulator promptly if a breach affects your
        data.
      </p>
    </PolicySection>

    <PolicySection heading="Your rights">
      <p>Depending on where you live, you can ask us to:</p>
      <PolicyList
        items={[
          'Give you a copy of the personal data we hold about you.',
          'Correct anything inaccurate — you can edit most of it yourself in your account.',
          'Delete your account and personal data, except records we must keep by law.',
          'Restrict or object to our processing, or ask us to port your data elsewhere.',
          'Withdraw consent, where we relied on it.',
        ]}
      />
      <p>
        Email{' '}
        <a href={`mailto:${P.supportEmail}`} className="text-primary-dark font-semibold hover:underline">
          {P.supportEmail}
        </a>{' '}
        and we will respond within one month. You can also complain to the data protection authority
        where you live; we would rather you came to us first so we can put it right.
      </p>
    </PolicySection>

    <PolicySection heading="Children">
      <p>
        This store is not intended for children under 16, and we do not knowingly collect their data.
        If you believe a child has given us personal data, contact us and we will delete it.
      </p>
    </PolicySection>

    <PolicySection heading="Changes to this policy">
      <p>
        If we change how we use your data we will update this page and its date. For a significant
        change affecting you, we will email account holders. See also our{' '}
        <NavLink to="/policies/terms" className="text-primary-dark font-semibold hover:underline">
          Terms of Service
        </NavLink>
        .
      </p>
    </PolicySection>
  </PolicyLayout>
);
