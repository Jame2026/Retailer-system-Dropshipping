import { Card } from "../../common/Card";
import { Button } from "../../common/Button";
import { CheckCircle, Eye } from "lucide-solid";
import { formatCurrency } from "../../../utils/formatCurrency";
import { calculateRetailPrice } from "../../../utils/pricing";
import { FALLBACK_PRODUCT_IMAGE } from "../../../config/constants";
import { CjProductListItem } from "../../../types/catalog.types";
import { mergeProps, ParentComponent } from "solid-js";
export interface CjProductCardProps {
  product: CjProductListItem;
  onOpenDetail: (id: string) => void;
  badgeText?: string;
  className?: string;
}
export const CjProductCard: ParentComponent<CjProductCardProps> = __props => {
  const __propsWithDefaults = mergeProps({
    badgeText: 'In Store',
    className: ''
  } as const, __props);
  const productId = __propsWithDefaults.product.id || __propsWithDefaults.product.pid || '';
  const wholesaleCost = __propsWithDefaults.product.wholesaleCost ?? __propsWithDefaults.product.sellPrice ?? 10.0;
  const retailPrice = __propsWithDefaults.product.price ?? __propsWithDefaults.product.retailPrice ?? calculateRetailPrice(wholesaleCost);
  const imageUrl = __propsWithDefaults.product.image || __propsWithDefaults.product.productImage || FALLBACK_PRODUCT_IMAGE;
  const title = __propsWithDefaults.product.title || __propsWithDefaults.product.productName || 'Unnamed Product';
  return <Card hoverEffect className={`flex flex-col justify-between p-3.5 border-slate-200 hover:border-teal-400 transition-all rounded-2xl group shadow-sm ${__propsWithDefaults.className}`}>
      <div class="space-y-2.5">
        <div class="h-44 rounded-xl overflow-hidden bg-slate-50 border border-slate-100 flex items-center justify-center p-2 relative cursor-pointer" onClick={() => __propsWithDefaults.onOpenDetail(productId)}>
          <img src={imageUrl} alt={title} loading="lazy" onError={e => {
          (e.target as HTMLImageElement).src = FALLBACK_PRODUCT_IMAGE;
        }} class="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-200" />
          {__propsWithDefaults.product.tag && <span class={`absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-bold shadow-sm flex items-center gap-1 ${__propsWithDefaults.product.tag.includes('Trending') ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white' : __propsWithDefaults.product.tag.includes('Popular') ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white' : 'bg-teal-600 text-white'}`}>
              {__propsWithDefaults.product.tag}
            </span>}
          {__propsWithDefaults.product.pid && <div class="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-white/90 border border-slate-200 text-[10px] font-mono font-bold text-slate-700 shadow-xs">
              PID: {String(__propsWithDefaults.product.pid).slice(-6)}
            </div>}
        </div>

        <div>
          {__propsWithDefaults.product.category && <span class="text-[10px] uppercase font-bold text-teal-700 tracking-wider block mb-1 truncate" title={__propsWithDefaults.product.category}>
              {__propsWithDefaults.product.category}
            </span>}
          <h4 class="text-xs font-semibold text-slate-900 line-clamp-2 leading-relaxed cursor-pointer hover:text-teal-700" onClick={() => __propsWithDefaults.onOpenDetail(productId)} title={title}>
            {title}
          </h4>

          <div class="mt-2 flex items-baseline justify-between">
            <span class="text-base font-bold text-teal-700 font-mono">
              {formatCurrency(retailPrice)}
            </span>
            <span class="text-[11px] text-slate-400 font-mono">
              Cost: {formatCurrency(wholesaleCost)}
            </span>
          </div>
        </div>
      </div>

      <div class="pt-2.5 mt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
        <div class="flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
          <CheckCircle class="w-3.5 h-3.5 text-emerald-600" />
          <span>{__propsWithDefaults.badgeText}</span>
        </div>

        <Button variant="outline" size="sm" className="text-xs h-8 px-3 text-slate-700 hover:bg-slate-50" onClick={() => __propsWithDefaults.onOpenDetail(productId)}>
          <Eye class="w-3.5 h-3.5 mr-1 text-slate-400" />
          Details
        </Button>
      </div>
    </Card>;
};
