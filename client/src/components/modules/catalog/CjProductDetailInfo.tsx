import { A } from "@solidjs/router";
import { CheckCircle, Copy, Check } from "lucide-solid";
import { formatCurrency } from "../../../utils/formatCurrency";
import { CjProductDetail } from "../../../types/catalog.types";
import { ParentComponent } from "solid-js";
export interface CjProductDetailInfoProps {
  productDetail: CjProductDetail;
  mainSku: string;
  sellPrice: number;
  retailPrice: number;
  copiedKey: string | null;
  onCopySku: (sku: string, key: string) => void;
}
export const CjProductDetailInfo: ParentComponent<CjProductDetailInfoProps> = __props => {
  return <div class="space-y-4">
      <div class="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2.5 text-xs">
        <div class="flex items-center justify-between pb-2 border-b border-slate-200">
          <span class="text-slate-500 font-medium">Product SKU:</span>
          <div class="flex items-center gap-1.5">
            <span class="font-mono font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
              {__props.mainSku}
            </span>
            <button type="button" onClick={() => __props.onCopySku(__props.mainSku, 'meta')} class="p-1 rounded-md text-slate-500 hover:text-teal-700 hover:bg-slate-200/60 transition-colors" title="Copy SKU number" aria-label="Copy SKU number">
              {__props.copiedKey === 'meta' ? <Check class="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" /> : <Copy class="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <div class="flex items-center justify-between text-sm">
          <span class="text-slate-500">Factory Base Price:</span>
          <span class="font-mono font-bold text-slate-900 text-base">
            {formatCurrency(__props.sellPrice)}
          </span>
        </div>
        <div class="flex items-center justify-between text-sm">
          <span class="text-slate-500">Store Retail Price:</span>
          <span class="font-mono font-bold text-teal-700 text-base">
            {formatCurrency(__props.retailPrice)}
          </span>
        </div>
        <div class="flex items-center justify-between pt-2 border-t border-slate-200">
          <span class="text-slate-500">Category:</span>
          <span class="font-semibold text-slate-800">
            {__props.productDetail.categoryName || 'General'}
          </span>
        </div>
        {__props.productDetail.productWeight && <div class="flex items-center justify-between">
            <span class="text-slate-500">Weight:</span>
            <span class="font-mono text-slate-800">{__props.productDetail.productWeight} g</span>
          </div>}
      </div>

      <div class="space-y-2">
        <A href={`/admin/catalog?newSku=${__props.mainSku}&name=${encodeURIComponent(__props.productDetail.productName)}&cost=${__props.sellPrice}&image=${encodeURIComponent(__props.productDetail.productImage || '')}`} class="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-semibold transition-all">
          <span>🏷️ Set Custom Store Price & Rules</span>
        </A>

        <A href={`/admin/shipping?vid=${__props.productDetail.variants?.[0]?.vid || ''}`} class="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 border border-slate-200 hover:border-teal-300 text-xs font-semibold transition-all">
          <span>🚚 Check Live Shipping Freight & Times</span>
        </A>

        <div class="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
          <CheckCircle class="w-4 h-4 text-emerald-600" />
          <span>Automatically Active in Store</span>
        </div>
      </div>
    </div>;
};
