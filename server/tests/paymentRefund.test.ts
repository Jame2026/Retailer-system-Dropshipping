import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import './helpers/fakePaymentSettings.js';

type RefundModule = typeof import('../services/paymentRefund.service.js');

let refund: RefundModule;

const paidOrder = {
  id: 'o1',
  orderNumber: '#1001',
  currency: 'USD',
  paidAmountCents: 6849,
  refundedAmountCents: 0,
  paymentIntentId: 'pi_123',
};

before(async () => {
  refund = await import('../services/paymentRefund.service.js');
});

describe('Refundable amount is computed from what Stripe captured (DS-19)', () => {
  it('reports the full captured amount as refundable', () => {
    const view = refund.refundableView(paidOrder);
    assert.equal(view.paidCents, 6849);
    assert.equal(view.refundableCents, 6849);
  });

  it('subtracts what was already refunded', () => {
    const view = refund.refundableView({ ...paidOrder, refundedAmountCents: 2000 });
    assert.equal(view.refundableCents, 4849);
  });

  it('never reports a negative refundable amount', () => {
    const view = refund.refundableView({ ...paidOrder, refundedAmountCents: 9999 });
    assert.equal(view.refundableCents, 0);
  });

  it('treats an unpaid order as having nothing to refund', () => {
    const view = refund.refundableView({ ...paidOrder, paidAmountCents: null });
    assert.equal(view.refundableCents, 0);
  });
});

describe('Refund amounts are validated in integer cents (DS-19)', () => {
  const view = () => refund.refundableView(paidOrder);

  it('a null amount means the whole remaining amount', () => {
    assert.equal(refund.assertRefundAmount(null, view()), 6849);
  });

  it('accepts a partial amount inside the remainder', () => {
    assert.equal(refund.assertRefundAmount(2500, view()), 2500);
  });

  it('accepts exactly the remaining amount', () => {
    assert.equal(refund.assertRefundAmount(6849, view()), 6849);
  });

  it('refuses one cent more than the remainder', () => {
    assert.throws(() => refund.assertRefundAmount(6850, view()), /more than is left/);
  });

  it('refuses a fractional cent', () => {
    assert.throws(() => refund.assertRefundAmount(10.5, view()), /whole number/);
  });

  it('refuses zero and negative amounts', () => {
    assert.throws(() => refund.assertRefundAmount(0, view()), /at least 1 cent/);
    assert.throws(() => refund.assertRefundAmount(-100, view()), /at least 1 cent/);
  });

  it('refuses any refund once nothing is left', () => {
    const spent = refund.refundableView({ ...paidOrder, refundedAmountCents: 6849 });
    assert.throws(() => refund.assertRefundAmount(100, spent), /nothing left to refund/);
    assert.throws(() => refund.assertRefundAmount(null, spent), /nothing left to refund/);
  });

  it('accounts for an earlier partial refund', () => {
    const partial = refund.refundableView({ ...paidOrder, refundedAmountCents: 6000 });
    assert.equal(refund.assertRefundAmount(849, partial), 849);
    assert.throws(() => refund.assertRefundAmount(850, partial), /more than is left/);
  });
});
