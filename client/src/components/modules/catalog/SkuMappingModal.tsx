import React from 'react';
import { Dialog } from '../../common/Dialog.js';
import { Input } from '../../common/Input.js';
import { Select } from '../../common/Select.js';
import { Button } from '../../common/Button.js';
import { SkuMapping } from '../../../types/catalog.types.js';
import { formatCurrency } from '../../../utils/formatCurrency.js';
import { Zap, ShieldCheck, DollarSign } from 'lucide-react';

export interface SkuMappingModalProps {
  isOpen: boolean;
  onClose: () => void;
  mapping: Partial<SkuMapping> | null;
  onChangeMapping: (updated: Partial<SkuMapping>) => void;
  onSave: (e: React.FormEvent) => void;
  saving: boolean;
}

export const SkuMappingModal: React.FC<SkuMappingModalProps> = ({
  isOpen, onClose, mapping, onChangeMapping, onSave, saving,
}) => {
  if (!isOpen || !mapping) return null;

  const baseCost = Number(mapping.primaryCostPrice || 0);
  const shippingCost = Number(mapping.primaryShippingCost || 0);
  const multiplier = Number(mapping.markupMultiplier || 2.5);
  const buffer = Number(mapping.shippingBufferUsd || 3.0);
  const totalCost = baseCost + shippingCost;
  const rawSelling = totalCost * multiplier + buffer;
  const formulaSelling = rawSelling > 0 ? Math.floor(rawSelling) + 0.99 : 0;
  const currentSelling = mapping.calculatedSellingPrice !== undefined && mapping.calculatedSellingPrice > 0
    ? Number(mapping.calculatedSellingPrice)
    : formulaSelling;
  const estProfit = Math.max(0, currentSelling - totalCost);
  const estMargin = currentSelling > 0 ? Math.round((estProfit / currentSelling) * 100) : 0;

  return (
    <Dialog
      isOpen={isOpen} onClose={onClose}
      title={mapping.id ? 'Edit Product & Supplier Routing' : 'Add Product Routing Rule'}
      description="Connect your store product to suppliers for automated order fulfillment."
      maxWidth="xl"
    >
      <form onSubmit={onSave} className="space-y-4 text-slate-800">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Store SKU (Product Code)" value={mapping.storeSku || ''} onChange={(e) => onChangeMapping({ ...mapping, storeSku: e.target.value })} placeholder="e.g. CJ-DEMO-LAMP" required />
          <Input label="Product Title" value={mapping.productName || ''} onChange={(e) => onChangeMapping({ ...mapping, productName: e.target.value })} placeholder="e.g. Wireless RGB Lamp" required />
        </div>

        <Input label="Product Image URL (Optional)" value={mapping.productImage || ''} onChange={(e) => onChangeMapping({ ...mapping, productImage: e.target.value })} placeholder="https://..." />

        <div className="p-3.5 rounded-xl bg-[#f0faf9] border border-[#0E8478]/25 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0E8478] uppercase tracking-wide">
              <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-400" /> Primary Supplier
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox" checked={mapping.isActive ?? true}
                onChange={(e) => onChangeMapping({ ...mapping, isActive: e.target.checked })}
                className="w-3.5 h-3.5 accent-[#0E8478]"
              />
              Auto-Dispatch Active
            </label>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Select
              label="Supplier"
              value={mapping.primarySupplier || 'CJ'}
              options={[{ value: 'CJ', label: 'CJ Dropshipping' }, { value: 'ZENDROP', label: 'Zendrop' }, { value: 'CUSTOM', label: 'Custom' }]}
              onChange={(e) => onChangeMapping({ ...mapping, primarySupplier: e.target.value as any })}
            />
            <Input label="Supplier SKU / VID" value={mapping.primarySupplierSku || ''} onChange={(e) => onChangeMapping({ ...mapping, primarySupplierSku: e.target.value })} placeholder="e.g. CJ-WATCH-01" required />
            <Input
              label="Wholesale ($)" type="number" step="0.01" value={mapping.primaryCostPrice ?? ''}
              onChange={(e) => {
                const c = Number(e.target.value);
                const p = Math.floor((c + shippingCost) * multiplier + buffer) + 0.99;
                onChangeMapping({ ...mapping, primaryCostPrice: c, calculatedSellingPrice: p });
              }}
              required
            />
            <Input
              label="Shipping ($)" type="number" step="0.01" value={mapping.primaryShippingCost ?? ''}
              onChange={(e) => {
                const s = Number(e.target.value);
                const p = Math.floor((baseCost + s) * multiplier + buffer) + 0.99;
                onChangeMapping({ ...mapping, primaryShippingCost: s, calculatedSellingPrice: p });
              }}
            />
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wide">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0E8478]" /> Backup Supplier (Failover - Optional)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="Backup Provider"
              value={mapping.backupSupplier || ''}
              options={[{ value: '', label: 'None' }, { value: 'ZENDROP', label: 'Zendrop' }, { value: 'CUSTOM', label: 'Custom' }]}
              onChange={(e) => onChangeMapping({ ...mapping, backupSupplier: (e.target.value || undefined) as any })}
            />
            <Input label="Backup SKU" value={mapping.backupSupplierSku || ''} onChange={(e) => onChangeMapping({ ...mapping, backupSupplierSku: e.target.value })} placeholder="ZD-WATCH-01" />
            <Input label="Backup Cost ($)" type="number" step="0.01" value={mapping.backupCostPrice ?? ''} onChange={(e) => onChangeMapping({ ...mapping, backupCostPrice: Number(e.target.value) })} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            label="Markup Multiplier" type="number" step="0.1" value={mapping.markupMultiplier ?? 2.5}
            onChange={(e) => {
              const m = Number(e.target.value);
              const p = Math.floor(totalCost * m + buffer) + 0.99;
              onChangeMapping({ ...mapping, markupMultiplier: m, calculatedSellingPrice: p });
            }}
          />
          <Input
            label="Shipping Buffer ($)" type="number" step="0.5" value={mapping.shippingBufferUsd ?? 3.0}
            onChange={(e) => {
              const b = Number(e.target.value);
              const p = Math.floor(totalCost * multiplier + b) + 0.99;
              onChangeMapping({ ...mapping, shippingBufferUsd: b, calculatedSellingPrice: p });
            }}
          />
          <Input
            label="Selling Price ($)" type="number" step="0.01"
            value={mapping.calculatedSellingPrice !== undefined ? mapping.calculatedSellingPrice : formulaSelling}
            onChange={(e) => onChangeMapping({ ...mapping, calculatedSellingPrice: Number(e.target.value) })} required
          />
        </div>

        <div className="p-3.5 rounded-xl bg-[#f0faf9] border border-[#0E8478]/25 flex items-center justify-between text-xs">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#0E8478] flex items-center gap-1">
              <DollarSign className="w-3 h-3" /> Live Retail Price
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-base font-extrabold text-slate-900 font-mono">{formatCurrency(currentSelling)}</span>
              <button type="button" onClick={() => onChangeMapping({ ...mapping, calculatedSellingPrice: formulaSelling })} className="text-[10px] text-[#0E8478] hover:underline font-semibold cursor-pointer">
                Reset ({formatCurrency(formulaSelling)})
              </button>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#0E8478]">Net Profit</span>
            <p className="text-base font-black text-[#0E8478] font-mono">
              +{formatCurrency(estProfit)} <span className="text-xs font-bold">({estMargin}%)</span>
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" isLoading={saving}>Save Product Rule</Button>
        </div>
      </form>
    </Dialog>
  );
};
