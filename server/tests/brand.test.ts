import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { LOGO_SEASON_MODES, updateBrandSchema } from '../validators/brand.validator.js';

describe('brand settings validation', () => {
  test('accepts Automatic, Classic and the four seasons', () => {
    assert.deepEqual([...LOGO_SEASON_MODES], ['auto', 'classic', 'spring', 'summer', 'autumn', 'winter']);
    for (const logoSeason of LOGO_SEASON_MODES) assert.equal(updateBrandSchema.parse({ logoSeason }).logoSeason, logoSeason);
  });
  test('refuses anything else with a readable message', () => {
    for (const body of [{}, { logoSeason: 'monsoon' }, { logoSeason: 'WINTER' }, { logoSeason: 3 }]) {
      const result = updateBrandSchema.safeParse(body);
      assert.equal(result.success, false, JSON.stringify(body));
      assert.match(result.error!.issues[0].message, /Automatic, Classic/);
    }
  });
  test('drops unknown fields', () => {
    assert.deepEqual(updateBrandSchema.parse({ logoSeason: 'auto', storeName: 'x' }), { logoSeason: 'auto' });
  });
});
