type Row = Record<string, any>;

// ── Allowlist ──
// Customers only get fields named here. A new internal column stays hidden
// until someone adds it on purpose (supplier cost, notes and IDs never leak).
const ORDER_FIELDS = [
  'id', 'orderNumber', 'orderCreatedAt', 'customerEmail', 'customerPhone',
  'shippingName', 'shippingAddress1', 'shippingAddress2', 'shippingCity',
  'shippingProvince', 'shippingProvinceCode', 'shippingZip', 'shippingCountry',
  'shippingCountryCode', 'currency', 'totalPrice', 'subtotalPrice', 'totalShipping',
  'totalTax', 'financialStatus', 'status', 'holdExpiresAt', 'releasedAt',
  'dispatchedAt', 'cancelledAt', 'createdAt', 'updatedAt',
] as const;

const ITEM_FIELDS = [
  'id', 'title', 'variantTitle', 'storeSku', 'quantity', 'price',
  'externalProductId', 'externalVariantId', 'imageUrl',
] as const;

const FULFILLMENT_FIELDS = [
  'id', 'trackingNumber', 'trackingCompany', 'trackingUrl', 'status', 'createdAt',
] as const;

function pick(row: Row, fields: readonly string[]): Row {
  const out: Row = {};
  for (const key of fields) {
    if (row[key] !== undefined) out[key] = row[key];
  }
  return out;
}

/** Safe version of an order for the customer who owns it. Staff keep the full row. */
export function toCustomerOrder(order: Row): Row {
  const view = pick(order, ORDER_FIELDS);
  if (Array.isArray(order.items)) {
    view.items = order.items.map((item: Row) => pick(item, ITEM_FIELDS));
  }
  if (Array.isArray(order.fulfillments)) {
    view.fulfillments = order.fulfillments.map((f: Row) => pick(f, FULFILLMENT_FIELDS));
  }
  return view;
}