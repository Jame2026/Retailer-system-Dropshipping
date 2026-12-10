import { ProductVariantOption } from '../components/storefront/ProductCard.js';

export interface AttributeOptionValue {
  value: string;
  image?: string;
  swatch?: string | null;
}

export interface AttributeGroup {
  name: string;
  values: AttributeOptionValue[];
}

const COLOR_SWATCH_TOKENS: Array<[string, string]> = [
  ['army green', '#4B5320'],
  ['dark green', '#166534'],
  ['light green', '#86EFAC'],
  ['sky blue', '#38BDF8'],
  ['light blue', '#93C5FD'],
  ['dark blue', '#1E3A8A'],
  ['navy blue', '#1E293B'],
  ['royal blue', '#2563EB'],
  ['meters white', '#F5F0E6'],
  ['off white', '#FAF7F0'],
  ['wine red', '#7F1D1D'],
  ['rose gold', '#E0BFB8'],
  ['dark grey', '#374151'],
  ['dark gray', '#374151'],
  ['light grey', '#D1D5DB'],
  ['light gray', '#D1D5DB'],
  ['black', '#18181B'],
  ['white', '#FFFFFF'],
  ['red', '#DC2626'],
  ['blue', '#2563EB'],
  ['navy', '#1E293B'],
  ['green', '#16A34A'],
  ['olive', '#6B7228'],
  ['pink', '#F472B6'],
  ['rose', '#FB7185'],
  ['purple', '#9333EA'],
  ['violet', '#8B5CF6'],
  ['yellow', '#EAB308'],
  ['orange', '#F97316'],
  ['beige', '#E6D8C3'],
  ['khaki', '#C3B091'],
  ['cream', '#FFFDD0'],
  ['apricot', '#FBC99D'],
  ['brown', '#7C4725'],
  ['coffee', '#6F4E37'],
  ['camel', '#C19A6B'],
  ['tan', '#D2B48C'],
  ['grey', '#6B7280'],
  ['gray', '#6B7280'],
  ['silver', '#CBD5E1'],
  ['gold', '#D4AF37'],
  ['burgundy', '#800020'],
  ['champagne', '#F7E7CE'],
];

const PREFERRED_ORDER = ['Color', 'Size', 'Style', 'Material', 'Option', 'Capacity'];

export function resolveColorSwatch(label: string): string | null {
  const lower = label.toLowerCase().trim();
  for (const [token, hex] of COLOR_SWATCH_TOKENS) {
    if (lower.includes(token)) return hex;
  }
  return null;
}

export function getVariantAttrs(variant: ProductVariantOption): Record<string, string> {
  if (variant.attributes && Object.keys(variant.attributes).length > 0) {
    return variant.attributes;
  }
  const attrs: Record<string, string> = {};
  if (variant.color) attrs.Color = variant.color;
  if (variant.size) attrs.Size = variant.size;
  if (Object.keys(attrs).length > 0) return attrs;

  const parts = variant.name.split('/').map((s) => s.trim()).filter(Boolean);
  if (parts.length === 2) {
    attrs.Color = parts[0];
    attrs.Size = parts[1];
  }
  return attrs;
}

export function extractAttributeGroups(variants: ProductVariantOption[]): AttributeGroup[] {
  const map = new Map<string, Map<string, AttributeOptionValue>>();

  for (const variant of variants) {
    const attrs = getVariantAttrs(variant);
    for (const [key, value] of Object.entries(attrs)) {
      if (!value) continue;
      if (!map.has(key)) map.set(key, new Map());
      const valueMap = map.get(key)!;
      if (!valueMap.has(value)) {
        valueMap.set(value, {
          value,
          image: key === 'Color' ? variant.image : undefined,
          swatch: key === 'Color' ? resolveColorSwatch(value) : undefined,
        });
      }
    }
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => {
      const idxA = PREFERRED_ORDER.indexOf(a);
      const idxB = PREFERRED_ORDER.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    })
    .map(([name, valueMap]) => ({ name, values: Array.from(valueMap.values()) }));
}

export function pickMatchingVariant(
  variants: ProductVariantOption[],
  currentSelected: ProductVariantOption | null,
  attrKey: string,
  attrValue: string
): ProductVariantOption | null {
  const currentAttrs = currentSelected ? getVariantAttrs(currentSelected) : {};
  const desired = { ...currentAttrs, [attrKey]: attrValue };

  const exactMatch = variants.find((v) => {
    const attrs = getVariantAttrs(v);
    return Object.entries(desired).every(([k, val]) => attrs[k] === val);
  });
  if (exactMatch) return exactMatch;

  return (
    variants.find((v) => getVariantAttrs(v)[attrKey] === attrValue && (v.inventory ?? 1) > 0) ||
    variants.find((v) => getVariantAttrs(v)[attrKey] === attrValue) ||
    currentSelected
  );
}

export function isAttributeChoiceInStock(
  variants: ProductVariantOption[],
  currentSelected: ProductVariantOption | null,
  attrKey: string,
  attrValue: string
): boolean {
  const currentAttrs = currentSelected ? getVariantAttrs(currentSelected) : {};
  const siblingMatches = variants.filter((v) => {
    const attrs = getVariantAttrs(v);
    if (attrs[attrKey] !== attrValue) return false;
    return Object.entries(currentAttrs).every(([k, val]) => k === attrKey || attrs[k] === val);
  });

  const pool = siblingMatches.length > 0
    ? siblingMatches
    : variants.filter((v) => getVariantAttrs(v)[attrKey] === attrValue);

  return pool.some((v) => typeof v.inventory !== 'number' || v.inventory > 0);
}
