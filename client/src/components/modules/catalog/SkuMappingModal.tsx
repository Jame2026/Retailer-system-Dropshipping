import React, { useState } from 'react';
import { Dialog } from '../../common/Dialog.js';
import { Input } from '../../common/Input.js';
import { Select } from '../../common/Select.js';
import { Button } from '../../common/Button.js';
import { SkuMapping } from '../../../types/catalog.types.js';
import { Package } from 'lucide-react';
import { SkuPriceSummary } from './SkuPriceSummary.js';

export interface SkuMappingModalProps {
  isOpen: boolean;
  onClose: () => void;
  mapping: Partial<SkuMapping> | null;
  onChangeMapping: (updated: Partial<SkuMapping>) => void;
  onSave: (e: React.FormEvent) => void;
  saving: boolean;
}

const Section: React.FC<{ step: number; title: string; hint?: string; aside?: React.ReactNode; children: React.ReactNode }> = ({
  step, title, hint, aside, children,
}) => (
  <section className="space-y-3 border-t border-line pt-5 first:border-t-0 first:pt-0">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-deep text-xs font-bold text-primary">{step}</span>
        <div>
          <h4 className="text-base font-semibold text-slate-900">{title}</h4>
          {hint && <p className="text-sm text-slate-500">{hint}</p>}
        </div>
      </div>
      {aside}
    </div>
    <div className="sm:pl-9">{children}</div>
  </section>
);

/** Rounded to the store's .99 price points, as the pricing rules do. */
const priceFrom = (cost: number, multiplier: number, buffer: number) => {
  const raw = cost * multiplier + buffer;
  return raw > 0 ? Math.floor(raw) + 0.99 : 0;
};

export const SkuMappingModal: React.FC<SkuMappingModalProps> = ({
  isOpen, onClose, mapping, onChangeMapping, onSave, saving,
}) => {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  if (!isOpen || !mapping) return null;

  const set = (patch: Partial<SkuMapping>) => onChangeMapping({ ...mapping, ...patch });
  const baseCost = Number(mapping.primaryCostPrice || 0);
  const shippingCost = Number(mapping.primaryShippingCost || 0);
  const multiplier = Number(mapping.markupMultiplier || 2.5);
  const buffer = Number(mapping.shippingBufferUsd ?? 3.0);
  const formulaSelling = priceFrom(baseCost + shippingCost, multiplier, buffer);
  const currentSelling = mapping.calculatedSellingPrice !== undefined && mapping.calculatedSellingPrice > 0
    ? Number(mapping.calculatedSellingPrice)
    : formulaSelling;
  const hasBackup = Boolean(mapping.backupSupplier);
  const image = mapping.productImage?.trim();

  return (
    <Dialog
      isOpen={isOpen} onClose={onClose}
      title={mapping.id ? 'Edit product routing' : 'Add product routing'}
      description="Choose which supplier fills orders for this product, and at what price you sell it."
      maxWidth="3xl"
    >
      <form onSubmit={onSave} className="space-y-6 text-slate-800">
        <div className="flex items-center gap-4 rounded-xl border border-line bg-surface/60 p-3">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-card">
            {image && image !== failedImage ? (
              <img src={image} alt="" className="h-full w-full object-cover" onError={() => setFailedImage(image)} />
            ) : (
              <Package className="h-6 w-6 text-slate-400" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-slate-900">{mapping.productName || 'New product'}</p>
            <p className="truncate font-mono text-sm text-slate-500">{mapping.storeSku || 'No store SKU yet'}</p>
          </div>
        </div>

        <Section step={1} title="Product" hint="How the product appears in your store.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Product title" value={mapping.productName || ''} onChange={(e) => set({ productName: e.target.value })} placeholder="e.g. Wireless RGB Lamp" required />
            <Input label="Store SKU" value={mapping.storeSku || ''} onChange={(e) => set({ storeSku: e.target.value })} placeholder="e.g. CJ-DEMO-LAMP" required className="font-mono" />
          </div>
          <div className="mt-4">
            <Input label="Image URL (optional)" value={mapping.productImage || ''} onChange={(e) => set({ productImage: e.target.value })} placeholder="https://..." />
          </div>
        </Section>

        <Section
          step={2}
          title="Main supplier"
          hint="Paid orders are sent here automatically."
          aside={(
            <label className="flex cursor-pointer items-center gap-2 rounded-full border border-line bg-card px-3 py-1.5 text-sm font-medium text-slate-700">
              <input type="checkbox" checked={mapping.isActive ?? true} onChange={(e) => set({ isActive: e.target.checked })} className="h-4 w-4 accent-primary-dark" />
              Send orders automatically
            </label>
          )}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Supplier"
              value={mapping.primarySupplier || 'CJ'}
              options={[{ value: 'CJ', label: 'CJ Dropshipping' }, { value: 'CUSTOM', label: 'Custom' }]}
              onChange={(e) => set({ primarySupplier: e.target.value as SkuMapping['primarySupplier'] })}
            />
            <Input label="Supplier SKU or variant ID" value={mapping.primarySupplierSku || ''} onChange={(e) => set({ primarySupplierSku: e.target.value })} placeholder="e.g. CJ-WATCH-01" required className="font-mono" />
            <Input
              label="Product cost (USD)" type="number" step="0.01" min="0" value={mapping.primaryCostPrice ?? ''} required
              helperText="What the supplier charges you per item."
              onChange={(e) => { const c = Number(e.target.value); set({ primaryCostPrice: c, calculatedSellingPrice: priceFrom(c + shippingCost, multiplier, buffer) }); }}
            />
            <Input
              label="Supplier shipping (USD)" type="number" step="0.01" min="0" value={mapping.primaryShippingCost ?? ''}
              helperText="Freight the supplier charges per order."
              onChange={(e) => { const s = Number(e.target.value); set({ primaryShippingCost: s, calculatedSellingPrice: priceFrom(baseCost + s, multiplier, buffer) }); }}
            />
          </div>
        </Section>

        <Section step={3} title="Backup supplier" hint="Optional. Used only if the main supplier can't fill an order.">
          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="Backup supplier"
              value={mapping.backupSupplier || ''}
              options={[{ value: '', label: 'None' }, { value: 'CUSTOM', label: 'Custom' }]}
              onChange={(e) => set({ backupSupplier: (e.target.value || undefined) as SkuMapping['backupSupplier'] })}
            />
            {hasBackup && (
              <>
                <Input label="Backup SKU" value={mapping.backupSupplierSku || ''} onChange={(e) => set({ backupSupplierSku: e.target.value })} placeholder="e.g. ZD-WATCH-01" className="font-mono" />
                <Input label="Backup cost (USD)" type="number" step="0.01" min="0" value={mapping.backupCostPrice ?? ''} onChange={(e) => set({ backupCostPrice: Number(e.target.value) })} />
              </>
            )}
          </div>
        </Section>

        <Section step={4} title="Price" hint="Selling price = your cost × markup + buffer, rounded to .99. You can type your own price.">
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Markup" type="number" step="0.1" min="0" value={mapping.markupMultiplier ?? 2.5} helperText="e.g. 2.5 = 2.5× your cost"
              onChange={(e) => { const m = Number(e.target.value); set({ markupMultiplier: m, calculatedSellingPrice: priceFrom(baseCost + shippingCost, m, buffer) }); }}
            />
            <Input
              label="Buffer (USD)" type="number" step="0.5" min="0" value={mapping.shippingBufferUsd ?? 3.0} helperText="Added on top"
              onChange={(e) => { const b = Number(e.target.value); set({ shippingBufferUsd: b, calculatedSellingPrice: priceFrom(baseCost + shippingCost, multiplier, b) }); }}
            />
            <Input
              label="Selling price (USD)" type="number" step="0.01" min="0" required helperText="What customers pay"
              value={mapping.calculatedSellingPrice !== undefined ? mapping.calculatedSellingPrice : formulaSelling}
              onChange={(e) => set({ calculatedSellingPrice: Number(e.target.value) })}
            />
          </div>
          <div className="mt-4">
            <SkuPriceSummary
              productCost={baseCost} shippingCost={shippingCost} sellingPrice={currentSelling} formulaPrice={formulaSelling}
              onResetPrice={() => set({ calculatedSellingPrice: formulaSelling })}
            />
          </div>
        </Section>

        <div className="sticky -bottom-6 -mx-6 -mb-6 flex items-center justify-end gap-3 border-t border-line bg-card px-6 py-4">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" isLoading={saving}>{mapping.id ? 'Save changes' : 'Add product'}</Button>
        </div>
      </form>
    </Dialog>
  );
};
