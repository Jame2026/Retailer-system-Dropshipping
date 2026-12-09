import { describe, it, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
// Imported for its side effect: it sets the env vars config/env.ts validates on import.
import './helpers/fakeOrderStore.js';

type CartModule = typeof import('../services/cart.service.js');
let CartService: CartModule['CartService'];
let shippingForSubtotal: CartModule['shippingForSubtotal'];
let FREE_SHIPPING_THRESHOLD_CENTS: number;
let STANDARD_SHIPPING_FEE_CENTS: number;

before(async () => {
  const mod = await import('../services/cart.service.js');
  CartService = mod.CartService;
  shippingForSubtotal = mod.shippingForSubtotal;
  FREE_SHIPPING_THRESHOLD_CENTS = mod.FREE_SHIPPING_THRESHOLD_CENTS;
  STANDARD_SHIPPING_FEE_CENTS = mod.STANDARD_SHIPPING_FEE_CENTS;
});

type Product = {
  id: string;
  sku: string;
  title: string;
  price: number;
  image: string;
  category: string;
  variants?: Array<{ vid: string; name: string; sku: string; price: number; image?: string }>;
};

let catalog: Map<string, Product>;
let mappings: Array<{ storeSku: string; calculatedSellingPrice: number }>;
let lookups: string[];

function makeService() {
  return new CartService(
    async (id: string) => {
      lookups.push(id);
      return (catalog.get(id) as any) ?? null;
    },
    {
      skuMapping: {
        async findMany({ where }: any) {
          const wanted: string[] = where?.storeSku?.in ?? [];
          return mappings.filter((m) => wanted.includes(m.storeSku));
        },
      },
    } as any
  );
}

beforeEach(() => {
  lookups = [];
  mappings = [];
  catalog = new Map<string, Product>([
    [
      'P1',
      {
        id: 'P1',
        sku: 'SKU-1',
        title: 'Desk Lamp',
        price: 24.5,
        image: 'lamp.jpg',
        category: 'Home',
        variants: [
          { vid: 'V-BLACK', name: 'Black', sku: 'SKU-1-BLK', price: 24.5, image: 'black.jpg' },
          { vid: 'V-BRASS', name: 'Brass', sku: 'SKU-1-BRS', price: 39.95, image: 'brass.jpg' },
        ],
      },
    ],
    ['P2', { id: 'P2', sku: 'SKU-2', title: 'Notebook', price: 9.99, image: 'nb.jpg', category: 'Office' }],
  ]);
});

describe('Cart pricing is server-authoritative (DS-13)', () => {
  it('prices each line from the catalog variant, not from anything the client sends', async () => {
    // A tampered client would send price: 0.01 here; the input shape has nowhere to put it.
    const cart = await makeService().priceCart({
      items: [{ productId: 'P1', sku: 'SKU-1-BRS', variantId: 'V-BRASS', quantity: 2 }],
    });

    assert.equal(cart.lines.length, 1);
    assert.equal(cart.lines[0].unitPriceCents, 3995);
    assert.equal(cart.lines[0].lineTotalCents, 7990);
    assert.equal(cart.lines[0].variantName, 'Brass');
    assert.equal(cart.subtotalCents, 7990);
  });

  it('falls back to the product price, then to the local SKU mapping', async () => {
    mappings = [{ storeSku: 'SKU-LEGACY', calculatedSellingPrice: 12.5 }];

    const cart = await makeService().priceCart({
      items: [
        { productId: 'P2', sku: 'SKU-2', quantity: 1 },
        { sku: 'SKU-LEGACY', quantity: 3 },
      ],
    });

    const bySku = new Map(cart.lines.map((l) => [l.sku, l]));
    assert.equal(bySku.get('SKU-2')!.unitPriceCents, 999);
    assert.equal(bySku.get('SKU-LEGACY')!.unitPriceCents, 1250);
    assert.equal(bySku.get('SKU-LEGACY')!.lineTotalCents, 3750);
  });

  it('refuses a cart it cannot price instead of guessing', async () => {
    await assert.rejects(
      () => makeService().priceCart({ items: [{ sku: 'SKU-GHOST', quantity: 1 }] }),
      /no longer available/
    );
  });

  it('refuses a variant that does not belong to the product', async () => {
    // Otherwise a client could pair a cheap variant id with an expensive product.
    await assert.rejects(
      () => makeService().priceCart({ items: [{ productId: 'P1', sku: 'SKU-1', variantId: 'V-NOPE', quantity: 1 }] }),
      /no longer available/
    );
  });

  it('merges duplicate lines so the per-line quantity cap cannot be split around', async () => {
    await assert.rejects(
      () =>
        makeService().priceCart({
          items: [
            { productId: 'P1', sku: 'SKU-1-BLK', variantId: 'V-BLACK', quantity: 15 },
            { productId: 'P1', sku: 'SKU-1-BLK', variantId: 'V-BLACK', quantity: 10 },
          ],
        }),
      /at most 20/
    );
  });

  it('rejects an empty cart and a non-positive quantity', async () => {
    await assert.rejects(() => makeService().priceCart({ items: [] }), /cart is empty/);
    await assert.rejects(
      () => makeService().priceCart({ items: [{ productId: 'P2', sku: 'SKU-2', quantity: 0 }] }),
      /Invalid quantity/
    );
  });

  it('looks each distinct product up once, however many lines reference it', async () => {
    await makeService().priceCart({
      items: [
        { productId: 'P1', sku: 'SKU-1-BLK', variantId: 'V-BLACK', quantity: 1 },
        { productId: 'P1', sku: 'SKU-1-BRS', variantId: 'V-BRASS', quantity: 1 },
      ],
    });
    assert.deepEqual(lookups, ['P1']);
  });
});

describe('Cart totals (DS-14)', () => {
  it('derives shipping from the server subtotal', () => {
    assert.equal(shippingForSubtotal(0), 0);
    assert.equal(shippingForSubtotal(100), STANDARD_SHIPPING_FEE_CENTS);
    assert.equal(shippingForSubtotal(FREE_SHIPPING_THRESHOLD_CENTS - 1), STANDARD_SHIPPING_FEE_CENTS);
    assert.equal(shippingForSubtotal(FREE_SHIPPING_THRESHOLD_CENTS), 0);
  });

  it('charges flat shipping under the threshold and nothing at or above it', async () => {
    const svc = makeService();

    const small = await svc.priceCart({ items: [{ productId: 'P2', sku: 'SKU-2', quantity: 1 }] });
    assert.equal(small.subtotalCents, 999);
    assert.equal(small.shippingCents, STANDARD_SHIPPING_FEE_CENTS);
    assert.equal(small.totalCents, 999 + STANDARD_SHIPPING_FEE_CENTS);

    const large = await svc.priceCart({ items: [{ productId: 'P1', sku: 'SKU-1-BRS', variantId: 'V-BRASS', quantity: 2 }] });
    assert.equal(large.subtotalCents, 7990);
    assert.equal(large.shippingCents, 0);
    assert.equal(large.totalCents, 7990);
  });

  it('keeps totals exact in integer cents where float arithmetic would drift', async () => {
    catalog.set('P3', { id: 'P3', sku: 'SKU-3', title: 'Cable', price: 0.1, image: 'c.jpg', category: 'Tech' });

    const cart = await makeService().priceCart({ items: [{ productId: 'P3', sku: 'SKU-3', quantity: 3 }] });

    // 0.1 * 3 === 0.30000000000000004 in floating point.
    assert.equal(cart.subtotalCents, 30);
    assert.notEqual(0.1 * 3, 0.3);
  });
});
