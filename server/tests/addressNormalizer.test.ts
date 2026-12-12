import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAddress } from '../utils/addressNormalizer.js';

describe('normalizeAddress', () => {
  it('validates US states and 5-digit ZIP codes', () => {
    const ok = normalizeAddress({
      name: 'Alex Morgan', address1: '742 Evergreen Terrace', city: 'Austin',
      province: 'New York', zip: '10001', country_code: 'US',
    });
    assert.equal(ok.isValid, true);
    assert.equal(ok.stateCode, 'NY');
    assert.equal(ok.stateName, 'New York');

    const bad = normalizeAddress({
      name: 'Alex Morgan', address1: '742 Evergreen Terrace', city: 'Austin',
      province: 'BTB', zip: '78701', country_code: 'US',
    });
    assert.equal(bad.isValid, false);
    assert.match(bad.validationErrors.join('; '), /Invalid US state\/province: BTB/);
  });

  it('accepts international provinces and postal codes when country is non-US', () => {
    const gb = normalizeAddress({
      name: 'Alex Morgan', address1: '10 Downing St', city: 'London',
      province: 'Greater London', zip: 'SW1A 1AA', country_code: 'GB',
    });
    assert.equal(gb.isValid, true);
    assert.equal(gb.country, 'United Kingdom');
    assert.equal(gb.zipCode, 'SW1A 1AA');
  });
});
