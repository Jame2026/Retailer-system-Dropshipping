import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  EU_STOCK_WEIGHT,
  TREND_MATCH_WEIGHT,
  TrendCandidate,
  listingScore,
  rankEuropeTrending,
  titleMatchesKeyword,
} from '../services/europeTrending.ranking.js';

const candidate = (id: string, title: string, listedNum: number): TrendCandidate => ({
  id, sku: `SKU-${id}`, title, price: 10, image: 'img.jpg', category: 'Home', listedNum,
});

describe('Europe trending: keyword matching', () => {
  test('matches when every significant word of the trend is in the title', () => {
    assert.equal(titleMatchesKeyword('Portable Air Fryer 5L Stainless', 'air fryer'), true);
    assert.equal(titleMatchesKeyword('Heated Winter Gloves Touch Screen', 'winter gloves'), true);
    assert.equal(titleMatchesKeyword('Heated Winter Hat', 'winter gloves'), false);
  });

  test('ignores case, accents and punctuation', () => {
    assert.equal(titleMatchesKeyword('LED Lampe für Schreibtisch', 'Lampe'), true);
    assert.equal(titleMatchesKeyword('Crème Hydratante Visage', 'creme'), true);
  });

  test('does not match a news trend on one shared word', () => {
    assert.equal(titleMatchesKeyword('Football Training Cones Set', 'bayern dortmund football'), false);
  });

  test('a trend made only of short words never matches', () => {
    assert.equal(titleMatchesKeyword('USB C Hub', 'usb c'), false);
  });
});

describe('Europe trending: ranking', () => {
  test('a European search-trend match outranks a far more listed global product', () => {
    const ranked = rankEuropeTrending(
      [candidate('global', 'Magic Shadow Humidifier', 24_000), candidate('gloves', 'Winter Gloves Touch', 900)],
      { DE: ['winter gloves'], FR: ['winter gloves'] },
      {},
    );
    assert.deepEqual(ranked.map((item) => item.id), ['gloves', 'global']);
    assert.deepEqual(ranked[0].trendMarkets, ['DE', 'FR']);
    assert.equal(ranked[0].matchedKeyword, 'winter gloves');
    assert.equal(ranked[0].score, 2 * TREND_MATCH_WEIGHT + listingScore(900));
  });

  test('EU warehouse stock adds a boost and lists the markets', () => {
    const ranked = rankEuropeTrending(
      [candidate('a', 'Lash Lift Kit', 3_000), candidate('b', 'Desk Lamp', 3_000)],
      {},
      { GB: new Set(['a']), DE: new Set(['a']) },
    );
    assert.equal(ranked[0].id, 'a');
    assert.deepEqual(ranked[0].euStockMarkets, ['DE', 'GB']);
    assert.equal(ranked[0].score, EU_STOCK_WEIGHT + listingScore(3_000));
    assert.deepEqual(ranked[1].euStockMarkets, []);
  });

  test('duplicates from several CJ lists are merged, keeping the highest listing count', () => {
    const ranked = rankEuropeTrending(
      [candidate('x', 'Desk Lamp', 100), candidate('x', 'Desk Lamp', 500)],
      {},
      {},
    );
    assert.equal(ranked.length, 1);
    assert.equal(ranked[0].listedNum, 500);
  });

  test('ranks are 1-based, follow the sort and respect the limit', () => {
    const items = Array.from({ length: 30 }, (_, i) => candidate(`p${i}`, `Product ${i}`, i * 10));
    const ranked = rankEuropeTrending(items, {}, {}, 5);
    assert.deepEqual(ranked.map((item) => item.rank), [1, 2, 3, 4, 5]);
    assert.equal(ranked[0].id, 'p29');
  });

  test('negative or missing listing counts do not break scoring', () => {
    assert.equal(listingScore(-5), 0);
    assert.equal(rankEuropeTrending([], {}, {}).length, 0);
  });
});

describe('Europe trending: customer reply', () => {
  test('carries no wholesale cost, supplier pid, listing count or score', async () => {
    const { toCustomerItem } = await import('../services/europeTrending.service.js');
    const [ranked] = rankEuropeTrending([candidate('a', 'Desk Lamp', 900)], {}, {});
    const leaky = { ...ranked, wholesaleCost: 2.5, supplierPid: 'CJ-PID' } as typeof ranked;
    const reply = toCustomerItem(leaky) as unknown as Record<string, unknown>;
    for (const field of ['wholesaleCost', 'supplierPid', 'listedNum', 'score']) {
      assert.equal(field in reply, false, `${field} must not reach customers`);
    }
    assert.equal(reply.rank, 1);
  });
});

describe('Europe trending: customer titles', () => {
  test('removes seller jargon but keeps the product name', async () => {
    const { customerTitle } = await import('../integrations/cj/cj.trending.js');
    assert.equal(customerTitle('Dropshipping ICONSIGN Lash Lift Kit'), 'ICONSIGN Lash Lift Kit');
    assert.equal(customerTitle('Hot Selling Stone Crystal Pillar'), 'Stone Crystal Pillar');
    assert.equal(customerTitle('Winter Gloves Touch Screen'), 'Winter Gloves Touch Screen');
    assert.equal(customerTitle('Dropshipping'), 'Dropshipping');
  });
});
