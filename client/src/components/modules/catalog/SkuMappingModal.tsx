import { Dialog } from "../../common/Dialog";
import { Input } from "../../common/Input";
import { Button } from "../../common/Button";
import { SkuMapping } from "../../../types/catalog.types";
import { formatCurrency } from "../../../utils/formatCurrency";
import { Zap, ShieldCheck, DollarSign } from "lucide-solid";
import { ParentComponent } from "solid-js";
export interface SkuMappingModalProps {
  isOpen: boolean;
  onClose: () => void;
  mapping: Partial<SkuMapping> | null;
  onChangeMapping: (updated: Partial<SkuMapping>) => void;
  onSave: (e: Event) => void;
  saving: boolean;
}
export const SkuMappingModal: ParentComponent<SkuMappingModalProps> = __props => {
  const mapping = () => __props.mapping || {};
  const baseCost = () => Number(mapping().primaryCostPrice || 0);
  const shippingCost = () => Number(mapping().primaryShippingCost || 0);
  const multiplier = () => Number(mapping().markupMultiplier || 2.5);
  const buffer = () => Number(mapping().shippingBufferUsd || 3.0);
  const totalCost = () => baseCost() + shippingCost();
  const rawSelling = () => totalCost() * multiplier() + buffer();
  const formulaSelling = () => rawSelling() > 0 ? Math.floor(rawSelling()) + 0.99 : 0;
  const currentSelling = () => mapping().calculatedSellingPrice !== undefined && mapping().calculatedSellingPrice! > 0 ? Number(mapping().calculatedSellingPrice) : formulaSelling();
  const estProfit = () => Math.max(0, currentSelling() - totalCost());
  const estMargin = () => currentSelling() > 0 ? Math.round(estProfit() / currentSelling() * 100) : 0;
  return <Dialog isOpen={__props.isOpen && !!__props.mapping} onClose={__props.onClose} title={mapping().id ? 'Edit Product & Supplier Routing' : 'Add Product Routing Rule'} description="Connect your store product to CJ Dropshipping for automated order fulfillment." maxWidth="xl">
      <form onSubmit={__props.onSave} class="space-y-4 text-slate-800">
        <div class="grid grid-cols-2 gap-4">
          <Input label="Store SKU (Product Code)" value={mapping().storeSku || ''} onChange={e => __props.onChangeMapping({
          ...mapping(),
          storeSku: e.target.value
        })} placeholder="e.g. CJ-DEMO-LAMP" required />
          <Input label="Product Title" value={mapping().productName || ''} onChange={e => __props.onChangeMapping({
          ...mapping(),
          productName: e.target.value
        })} placeholder="e.g. Wireless RGB Lamp" required />
        </div>

        <div class="p-3.5 rounded-xl bg-teal-50/60 border border-teal-200 space-y-2.5">
          <div class="flex items-center gap-1.5 text-xs font-bold text-teal-800 uppercase tracking-wide">
            <Zap class="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
            Main Supplier (CJ Dropshipping)
          </div>
          <div class="grid grid-cols-3 gap-3">
            <Input label="Supplier SKU / ID" value={mapping().primarySupplierSku || ''} onChange={e => __props.onChangeMapping({
            ...mapping(),
            primarySupplierSku: e.target.value
          })} placeholder="e.g. CJ-WATCH-01" required />
            <Input label="Wholesale Cost ($)" type="number" step="0.01" value={mapping().primaryCostPrice ?? ''} onChange={e => __props.onChangeMapping({
            ...mapping(),
            primaryCostPrice: Number(e.target.value)
          })} required />
            <Input label="Supplier Shipping ($)" type="number" step="0.01" value={mapping().primaryShippingCost ?? ''} onChange={e => __props.onChangeMapping({
            ...mapping(),
            primaryShippingCost: Number(e.target.value)
          })} />
          </div>
        </div>

        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <div class="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wide">
            <ShieldCheck class="w-3.5 h-3.5 text-indigo-600" />
            Backup Supplier (Failover Protection - Optional)
          </div>
          <div class="grid grid-cols-2 gap-3">
            <Input label="Backup SKU" value={mapping().backupSupplierSku || ''} onChange={e => __props.onChangeMapping({
            ...mapping(),
            backupSupplierSku: e.target.value
          })} placeholder="ZD-WATCH-01" />
            <Input label="Backup Cost ($)" type="number" step="0.01" value={mapping().backupCostPrice ?? ''} onChange={e => __props.onChangeMapping({
            ...mapping(),
            backupCostPrice: Number(e.target.value)
          })} />
          </div>
        </div>

        <div class="grid grid-cols-3 gap-3">
          <Input label="Markup Multiplier" type="number" step="0.1" value={mapping().markupMultiplier ?? 2.5} onChange={e => {
          const m = Number(e.target.value);
          const p = Math.floor(totalCost() * m + buffer()) + 0.99;
          __props.onChangeMapping({
            ...mapping(),
            markupMultiplier: m,
            calculatedSellingPrice: p
          });
        }} />
          <Input label="Shipping Buffer ($)" type="number" step="0.5" value={mapping().shippingBufferUsd ?? 3.0} onChange={e => {
          const b = Number(e.target.value);
          const p = Math.floor(totalCost() * multiplier() + b) + 0.99;
          __props.onChangeMapping({
            ...mapping(),
            shippingBufferUsd: b,
            calculatedSellingPrice: p
          });
        }} />
          <Input label="Selling Price ($ USD)" type="number" step="0.01" value={mapping().calculatedSellingPrice !== undefined ? mapping().calculatedSellingPrice : formulaSelling()} onChange={e => __props.onChangeMapping({
          ...mapping(),
          calculatedSellingPrice: Number(e.target.value)
        })} required helperText="Manual retail price" />
        </div>

        <div class="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
          <div>
            <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1">
              <DollarSign class="w-3 h-3 text-emerald-600" />
              Live Retail Price
            </span>
            <div class="flex items-center gap-2 mt-0.5">
              <span class="text-base font-extrabold text-slate-900 font-mono">
                {formatCurrency(currentSelling())}
              </span>
              <button type="button" onClick={() => __props.onChangeMapping({
              ...mapping(),
              calculatedSellingPrice: formulaSelling()
            })} class="text-[10px] text-teal-700 hover:text-teal-900 underline font-semibold cursor-pointer">
                Reset to formula ({formatCurrency(formulaSelling())})
              </button>
            </div>
          </div>
          <div class="text-right">
            <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
              Net Profit
            </span>
            <p class="text-base font-black text-emerald-700 font-mono">
              +{formatCurrency(estProfit())}{' '}
              <span class="text-xs font-bold text-emerald-800">({estMargin()}%)</span>
            </p>
          </div>
        </div>

        <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <Button type="button" variant="ghost" onClick={__props.onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={__props.saving}>
            Save Product Rule
          </Button>
        </div>
      </form>
    </Dialog>;
};
