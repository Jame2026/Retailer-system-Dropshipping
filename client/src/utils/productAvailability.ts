export interface InventoryRecord {
  inventory?: number | null;
}

export function isVariantOutOfStock(variant?: InventoryRecord | null): boolean {
  return typeof variant?.inventory === 'number' && variant.inventory <= 0;
}

export function areAllVariantsOutOfStock(variants?: readonly InventoryRecord[] | null): boolean {
  return !!variants?.length && variants.every(isVariantOutOfStock);
}
