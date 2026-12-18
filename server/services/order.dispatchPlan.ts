import { OrderItem, SupplierType } from '@prisma/client';
import { mappingService } from './mapping.service.js';
import { cjProductService } from '../integrations/cj/cj.product.js';
import { cjClient } from '../integrations/cj/cj.client.js';

export interface PlannedLine {
  item: OrderItem;
  sku: string;
  vid?: string;
}

export type Plan = { supplier: SupplierType; lines: PlannedLine[] } | { blocked: string };

/**
 * Pick the CJ variant for an order line, or null when there is no single exact
 * match. Never falls back to the first variant: a wrong guess ships the wrong item.
 */
export function pickCjVariant(
  variants: ReadonlyArray<{ vid: string; variantSku?: string | null }>,
  want: { supplierSku: string; storeSku: string; externalVariantId?: string | null }
): string | null {
  const keys = new Set([want.supplierSku, want.storeSku].filter(Boolean));
  const matches = variants.filter((v) => keys.has(v.vid) || (v.variantSku ? keys.has(v.variantSku) : false));
  const vids = new Set(matches.map((v) => v.vid));
  if (vids.size === 1) return [...vids][0];
  if (vids.size > 1) return null;

  // A variant id from the store order is only trusted if it belongs to the mapped product.
  if (want.externalVariantId) {
    const own = variants.find((v) => v.vid === want.externalVariantId);
    if (own) return own.vid;
  }
  // A product with exactly one variant is unambiguous.
  return variants.length === 1 ? variants[0].vid : null;
}

/** Resolve every line to one supplier, an exact supplier SKU and (for CJ) an exact variant id. */
export async function planOrder(items: OrderItem[], forceSupplier?: SupplierType): Promise<Plan> {
  if (items.length === 0) return { blocked: 'Order has no items' };

  const first = await mappingService.resolveSku(items[0].storeSku, forceSupplier);
  if (!first) {
    return { blocked: `Unmapped SKU: ${items[0].storeSku}${forceSupplier ? ` (no ${forceSupplier} mapping)` : ''}` };
  }
  const supplier = forceSupplier ?? first.supplier;
  // CJ is the only supplier with an order API; CUSTOM mappings are fulfilled by hand.
  if (supplier !== SupplierType.CJ) {
    return { blocked: `Supplier ${supplier} cannot be dispatched automatically` };
  }

  const lines: PlannedLine[] = [];
  for (const item of items) {
    const resolved = await mappingService.resolveSku(item.storeSku, supplier);
    if (!resolved) return { blocked: `Unmapped SKU: ${item.storeSku} (no ${supplier} mapping)` };

    const line: PlannedLine = { item, sku: resolved.supplierSku };
    if (supplier === SupplierType.CJ) {
      const vid = resolved.supplierVid || (await findCjVid(resolved.supplierSku, resolved.supplierPid, item));
      if (!vid) return { blocked: `No exact CJ variant match for SKU ${item.storeSku}` };
      line.vid = vid;
    }
    lines.push(line);
  }
  return { supplier, lines };
}

async function findCjVid(supplierSku: string, supplierPid: string | null | undefined, item: OrderItem) {
  const candidate = supplierSku.replace(/^CJ-/, '');
  // The mapped supplier SKU may itself be a CJ variant id.
  const byVid = await cjClient
    .request('/product/variant/queryByVid', 'GET', undefined, { vid: candidate })
    .catch(() => null);
  if (byVid?.data?.vid && String(byVid.data.vid) === candidate) return candidate;

  const detail = await cjProductService.getProductDetail(supplierPid || candidate);
  if (!detail?.variants?.length) return null;
  return pickCjVariant(detail.variants, {
    supplierSku,
    storeSku: item.storeSku,
    externalVariantId: item.externalVariantId,
  });
}

/** Returns a reason when CJ reports too little stock; a failed stock lookup does not block. */
export async function checkCjStock(lines: PlannedLine[]): Promise<string | null> {
  for (const l of lines) {
    try {
      const stockRes = await cjClient.request('/product/stock/queryByVid', 'GET', undefined, { vid: l.vid });
      const available = stockRes?.data?.inventory ?? stockRes?.data?.stock ?? null;
      if (available !== null && available < l.item.quantity) {
        return `Insufficient stock for VID ${l.vid}: available ${available}, needed ${l.item.quantity}`;
      }
    } catch {
      // Non-fatal: CJ rejects the order itself if stock is really short.
    }
  }
  return null;
}
