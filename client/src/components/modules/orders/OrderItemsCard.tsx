import { Card } from "../../common/Card";
import { formatCurrency } from "../../../utils/formatCurrency";
import { PackageCheck, ShieldCheck, Package } from "lucide-solid";
import { mergeProps, ParentComponent } from "solid-js";
export interface OrderItemData {
  id: string;
  title: string;
  storeSku: string;
  price: number;
  quantity: number;
  imageUrl?: string | null;
  skuMapping?: {
    primarySupplierSku: string;
  } | null;
}
export interface OrderItemsCardProps {
  items?: OrderItemData[];
  totalPrice: number;
  currency?: string;
}
export const OrderItemsCard: ParentComponent<OrderItemsCardProps> = __props => {
  const __propsWithDefaults = mergeProps({
    items: [] as OrderItemData[],
    currency: 'USD'
  } as const, __props);
  return <Card className="space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
          <PackageCheck class="w-4 h-4 text-teal-600" />
          Ordered Items ({__propsWithDefaults.items.length})
        </h3>
        <span class="text-xs font-mono text-teal-700 font-bold">
          Total: {formatCurrency(__propsWithDefaults.totalPrice, __propsWithDefaults.currency)}
        </span>
      </div>

      <div class="divide-y divide-slate-100">
        {__propsWithDefaults.items.map(item => <div class="py-3.5 flex items-center justify-between gap-4">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-14 h-14 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center shadow-xs">
                {item.imageUrl ? <img src={item.imageUrl} alt={item.title} class="w-full h-full object-cover" /> : <Package class="w-6 h-6 text-slate-400" />}
              </div>
              <div class="space-y-1 min-w-0">
                <p class="text-sm font-bold text-slate-900 truncate max-w-md">{item.title}</p>
                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <span class="font-mono text-slate-500 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200 text-[11px]">
                    SKU: {item.storeSku}
                  </span>
                  {item.skuMapping ? <span class="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                      <ShieldCheck class="w-3 h-3 text-teal-600" />
                      CJ Ref: {item.skuMapping.primarySupplierSku}
                    </span> : <span class="text-[11px] font-semibold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                      Auto-Fulfill with CJ
                    </span>}
                </div>
              </div>
            </div>

            <div class="text-right shrink-0">
              <p class="text-sm font-bold text-slate-900 font-mono">
                {formatCurrency(item.price)}
              </p>
              <p class="text-xs text-slate-500 font-medium">Qty: {item.quantity}</p>
            </div>
          </div>)}
      </div>
    </Card>;
};
