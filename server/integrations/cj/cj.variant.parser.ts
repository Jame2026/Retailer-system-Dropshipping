import { CJProductVariant } from './cj.types.js';

const KEY_LABEL_MAP: Record<string, string> = {
  颜色: 'Color',
  color: 'Color',
  colour: 'Color',
  尺码: 'Size',
  尺寸: 'Size',
  大小: 'Size',
  size: 'Size',
  款式: 'Style',
  风格: 'Style',
  style: 'Style',
  材质: 'Material',
  material: 'Material',
  规格: 'Option',
  容量: 'Capacity',
};

function normalizeAttrKey(rawKey: string): string {
  const cleaned = rawKey.trim();
  const mapped = KEY_LABEL_MAP[cleaned] || KEY_LABEL_MAP[cleaned.toLowerCase()];
  if (mapped) return mapped;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function splitVariantKeyValues(variantKey: string, keyCount: number): string[] {
  const parts = variantKey
    .split('-')
    .map((p) => p.trim())
    .filter(Boolean);

  if (keyCount <= 1 || parts.length <= keyCount) {
    return parts;
  }

  // When a color/prefix contains hyphens (e.g. "Sky-Blue-XL"), join extra leading parts
  const extraCount = parts.length - keyCount;
  const first = parts.slice(0, extraCount + 1).join(' ');
  return [first, ...parts.slice(extraCount + 1)];
}

function stripTitlePrefix(fullName: string, productTitle: string): string {
  const cleanTitle = productTitle.trim();
  if (cleanTitle && fullName.toLowerCase().startsWith(cleanTitle.toLowerCase())) {
    const stripped = fullName.slice(cleanTitle.length).replace(/^[\s\-:/]+/, '').trim();
    if (stripped) return stripped;
  }
  return fullName.trim();
}

function resolveDisplayName(
  attrValues: string[],
  rawKey: string,
  rawEnName: unknown,
  productTitle: string
): string {
  if (attrValues.length > 0) return attrValues.join(' / ');
  if (rawKey) return rawKey;
  if (typeof rawEnName === 'string' || typeof rawEnName === 'number') {
    const str = String(rawEnName);
    if (str) return stripTitlePrefix(str, productTitle);
  }
  return 'Standard';
}

export function parseVariantInventory(raw: any): number {
  const candidates = [raw.inventoryNum, raw.totalInventory, raw.inventory];
  for (const val of candidates) {
    if (val !== null && val !== undefined && !Number.isNaN(Number(val))) {
      return Math.max(0, Math.floor(Number(val)));
    }
  }
  return 100;
}

export function parseCjVariantAttributes(
  rawVariant: any,
  productKeySet: unknown,
  productTitle: string
): Pick<CJProductVariant, 'variantKey' | 'variantName' | 'color' | 'size' | 'attributes'> {
  const rawKey = typeof rawVariant.variantKey === 'string' ? rawVariant.variantKey.trim() : '';
  const keys = Array.isArray(productKeySet)
    ? productKeySet.filter((k): k is string => typeof k === 'string' && Boolean(k.trim())).map(normalizeAttrKey)
    : [];

  const attributes: Record<string, string> = {};
  if (rawKey && keys.length > 0) {
    const values = splitVariantKeyValues(rawKey, keys.length);
    keys.forEach((key, idx) => {
      if (values[idx]) {
        attributes[key] = values[idx];
      }
    });
  } else if (rawKey) {
    const parts = splitVariantKeyValues(rawKey, 2);
    if (parts.length === 2) {
      attributes.Color = parts[0];
      attributes.Size = parts[1];
    }
  }

  const rawEnName =
    rawVariant.variantNameEn || rawVariant.nameen || rawVariant.variantName || rawVariant.name || '';
  const attrValues = Object.values(attributes).filter(Boolean);
  const displayName = resolveDisplayName(attrValues, rawKey, rawEnName, productTitle);

  return {
    variantKey: rawKey || undefined,
    variantName: displayName,
    color: attributes.Color,
    size: attributes.Size,
    attributes: Object.keys(attributes).length > 0 ? attributes : undefined,
  };
}
