import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { resolveSeason, seasonForDate, SEASON_STYLES, LOGO_SEASON_CHOICES } from '../src/config/brandSeasons.js';

const day = (month: number, date = 15) => new Date(2026, month - 1, date);

describe('logo season by date (European seasons)', () => {
  test('December to February is winter', () => {
    for (const m of [12, 1, 2]) assert.equal(seasonForDate(day(m)), 'winter', `month ${m}`);
  });
  test('March to May is spring, June to August summer, September to November autumn', () => {
    for (const m of [3, 4, 5]) assert.equal(seasonForDate(day(m)), 'spring');
    for (const m of [6, 7, 8]) assert.equal(seasonForDate(day(m)), 'summer');
    for (const m of [9, 10, 11]) assert.equal(seasonForDate(day(m)), 'autumn');
  });
  test('changes on the first and last day of a month, not mid-month', () => {
    assert.equal(seasonForDate(new Date(2026, 1, 28, 23, 59)), 'winter');
    assert.equal(seasonForDate(new Date(2026, 2, 1, 0, 0)), 'spring');
  });
});

describe('resolving the admin choice', () => {
  test('Automatic, or nothing saved yet, follows the date', () => {
    assert.equal(resolveSeason('auto', day(7)), 'summer');
    assert.equal(resolveSeason(undefined, day(10)), 'autumn');
  });
  test('a fixed choice ignores the date', () => {
    assert.equal(resolveSeason('classic', day(1)), 'classic');
    assert.equal(resolveSeason('spring', day(12)), 'spring');
  });
  test('an unknown value falls back to Classic', () => {
    assert.equal(resolveSeason('monsoon' as never, day(1)), 'classic');
  });
  test('every choice in admin has a style, and Automatic comes first', () => {
    assert.equal(LOGO_SEASON_CHOICES[0].value, 'auto');
    for (const c of LOGO_SEASON_CHOICES.slice(1)) assert.ok(SEASON_STYLES[c.value as keyof typeof SEASON_STYLES], c.value);
  });
});
