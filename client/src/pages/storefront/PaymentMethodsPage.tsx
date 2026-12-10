import React from 'react';
import { PolicyLayout, PolicySection, PolicyList } from '../../components/storefront/PolicyLayout.js';

export const PaymentMethodsPage: React.FC = () => (
  <PolicyLayout title="Payment Methods" intro="Current payment availability and what to expect before placing an order.">
    <PolicySection heading="Current payment availability">
      <p>This store does not currently have a live payment provider connected. Real Visa, Mastercard, wallet, or bank payments are not available yet.</p>
      <p>During local development, checkout may offer simulated payment outcomes so the order workflow can be tested. A simulation does not collect card details, contact a bank, or move real money.</p>
    </PolicySection>
    <PolicySection heading="Before making a real purchase">
      <PolicyList items={[
        <>Do not enter or send card numbers, security codes, bank passwords, or other payment credentials to this store.</>,
        <>Live payment methods will be listed here only after a payment provider has been approved, configured, and tested.</>,
        <>A simulated successful payment is a development test result, not a real payment receipt.</>,
      ]} />
    </PolicySection>
    <PolicySection heading="Questions">
      <p>For questions about payment availability, please contact the store before attempting to place an order.</p>
    </PolicySection>
  </PolicyLayout>
);
