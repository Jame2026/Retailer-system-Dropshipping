import { SkuMapping } from "../../../types/catalog.types";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "../../common/Table";
import { Button } from "../../common/Button";
import { formatCurrency } from "../../../utils/formatCurrency";
import { Edit2, Trash2, ShieldCheck, Zap, Package, ExternalLink } from "lucide-solid";
import { A } from "@solidjs/router";
import { ParentComponent, Show } from "solid-js";
export interface SkuMappingTableProps {
  mappings: SkuMapping[];
  loading?: boolean;
  onEditMapping?: (mapping: SkuMapping) => void;
  onDeleteMapping?: (id: string) => void;
}
export const SkuMappingTable: ParentComponent<SkuMappingTableProps> = __props => {
  const loadingView = <div class="w-full py-16 flex flex-col items-center justify-center text-slate-500 gap-3">
        <div class="w-8 h-8 border-2 border-teal-600 border-t-transparent rounded-full animate-spin"></div>
        <p class="text-xs font-semibold">Loading Store Products...</p>
      </div>;
  const emptyView = <div class="w-full py-16 border border-slate-200 rounded-2xl bg-white text-center shadow-xs p-6 space-y-3">
        <div class="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 text-teal-600 mx-auto flex items-center justify-center">
          <Package class="w-6 h-6" />
        </div>
        <h3 class="text-base font-bold text-slate-900">No Store Products Found</h3>
        <p class="text-xs text-slate-500 max-w-md mx-auto">
          All CJ Dropshipping products automatically sync to your store. Browse CJ marketplace or add custom product rules.
        </p>
        <A href="/admin/cj-products">
          <Button variant="primary" size="sm" className="mt-2 text-xs">
            Browse CJ Products <ExternalLink class="w-3.5 h-3.5 ml-1" />
          </Button>
        </A>
      </div>;
  return <Show when={!__props.loading} fallback={loadingView}><Show when={__props.mappings.length > 0} fallback={emptyView}><div class="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[28%] min-w-[210px]">Store Product</TableHead>
            <TableHead className="w-[18%] min-w-[150px]">Connected Supplier</TableHead>
            <TableHead className="w-[14%] min-w-[120px]">Backup Protection</TableHead>
            <TableHead className="w-[18%] min-w-[140px]">Pricing & Profit</TableHead>
            <TableHead className="w-[16%] min-w-[140px]">Fulfillment Status</TableHead>
            <TableHead className="w-[6%] min-w-[70px] text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {__props.mappings.map(mapping => {
          const totalCost = (mapping.primaryCostPrice || 0) + (mapping.primaryShippingCost || 0);
          const profit = Math.max(0, mapping.calculatedSellingPrice - totalCost);
          const margin = mapping.calculatedSellingPrice > 0 ? Math.round(profit / mapping.calculatedSellingPrice * 100) : 0;
          return <TableRow>
                <TableCell className="max-w-[220px]">
                  <div class="flex items-center gap-2.5">
                    <div class="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                      {mapping.productImage ? <img src={mapping.productImage} alt={mapping.productName} class="w-full h-full object-cover" /> : <Package class="w-4 h-4 text-slate-400" />}
                    </div>
                    <div class="min-w-0 flex-1">
                      <p class="text-xs text-slate-900 font-bold truncate max-w-[170px]" title={mapping.productName}>
                        {mapping.productName}
                      </p>
                      <span class="font-mono text-[10px] font-semibold text-teal-700 bg-teal-50 px-1.5 py-0.2 rounded border border-teal-200/60 inline-block mt-0.5">
                        SKU: {mapping.storeSku}
                      </span>
                    </div>
                  </div>
                </TableCell>

                <TableCell>
                  <div class="text-xs space-y-0.5 whitespace-nowrap">
                    <div class="flex items-center gap-1 font-bold text-slate-900">
                      <Zap class="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
                      <span>{mapping.primarySupplier === 'CJ' ? 'CJ Dropshipping' : mapping.primarySupplier}</span>
                    </div>
                    <p class="text-[11px] text-slate-500 font-mono truncate max-w-[140px]" title={mapping.primarySupplierSku}>
                      Ref: {mapping.primarySupplierSku || 'Auto-Sync'}
                    </p>
                    <p class="text-[11px] text-slate-600 font-medium">
                      Wholesale: <strong class="text-slate-900 font-semibold">{formatCurrency(mapping.primaryCostPrice)}</strong>
                    </p>
                  </div>
                </TableCell>

                <TableCell>
                  <div class="whitespace-nowrap">
                    {mapping.backupSupplier ? <div class="text-xs space-y-0.5">
                        <span class="font-semibold text-slate-800 flex items-center gap-1">
                          <ShieldCheck class="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          {mapping.backupSupplier}
                        </span>
                        <p class="text-[11px] text-slate-500">
                          Cost: {formatCurrency(mapping.backupCostPrice || mapping.primaryCostPrice)}
                        </p>
                      </div> : <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-50 text-slate-500 border border-slate-200 text-[11px] font-medium">
                        Direct CJ
                      </span>}
                  </div>
                </TableCell>

                <TableCell>
                  <div class="text-xs space-y-1 whitespace-nowrap">
                    <div class="flex items-center gap-1.5">
                      <span class="font-extrabold text-slate-900 font-mono text-sm">
                        {formatCurrency(mapping.calculatedSellingPrice)}
                      </span>
                      <span class="text-[10px] text-slate-400 font-mono">
                        ({mapping.markupMultiplier}x)
                      </span>
                    </div>
                    <div class="whitespace-nowrap">
                      <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        +{formatCurrency(profit)} ({margin}%)
                      </span>
                    </div>
                  </div>
                </TableCell>

                <TableCell>
                  <div class="whitespace-nowrap">
                    <span class={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${mapping.isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500 border border-slate-200'}`}>
                      <span class={`w-1.5 h-1.5 rounded-full ${mapping.isActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}></span>
                      {mapping.isActive ? 'Auto-Dispatch Ready' : 'Paused'}
                    </span>
                  </div>
                </TableCell>

                <TableCell className="text-right">
                  <div class="flex items-center justify-end gap-1">
                    {__props.onEditMapping && <Button variant="ghost" size="sm" onClick={() => __props.onEditMapping!(mapping)} title="Edit product rule & supplier" className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100">
                        <Edit2 class="w-3.5 h-3.5" />
                      </Button>}
                    {__props.onDeleteMapping && <Button variant="ghost" size="sm" onClick={() => __props.onDeleteMapping!(mapping.id)} title="Remove custom rule" className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-slate-100">
                        <Trash2 class="w-3.5 h-3.5" />
                      </Button>}
                  </div>
                </TableCell>
              </TableRow>;
        })}
        </TableBody>
      </Table>
    </div></Show></Show>;
};
