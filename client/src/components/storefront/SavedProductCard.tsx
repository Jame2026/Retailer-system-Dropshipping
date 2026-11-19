import { ProductItem } from "./ProductCard";
import { useCart } from "../../context/CartContext";
import { useSavedProducts } from "../../context/SavedProductsContext";
import { formatCurrency } from "../../utils/formatCurrency";
import { ShoppingBag, Trash2, Check, ExternalLink } from "lucide-solid";
import { A } from "@solidjs/router";
import { createSignal, ParentComponent } from "solid-js";
export interface SavedProductCardProps {
  product: ProductItem;
}
export const SavedProductCard: ParentComponent<SavedProductCardProps> = __props => {
  const {
    addToCart
  } = useCart();
  const {
    removeSavedProduct
  } = useSavedProducts();
  const [added, setAdded] = createSignal(false);
  const [imgSrc, setImgSrc] = createSignal(__props.product.image);
  const handleAdd = () => {
    addToCart(__props.product, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };
  return <div class="group bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between overflow-hidden">
      <div class="relative aspect-square w-full bg-slate-50 overflow-hidden">
        {__props.product.tag && <span class="absolute top-3 left-3 z-10 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-md shadow-xs bg-teal-600 text-white">
            {__props.product.tag}
          </span>}

        <img src={imgSrc()} alt={__props.product.title} onError={() => setImgSrc('https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80')} class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />

        <button onClick={() => removeSavedProduct(__props.product.id)} class="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-white/90 hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200/80 shadow-xs flex items-center justify-center transition-colors" title="Remove from saved" aria-label="Remove from saved">
          <Trash2 class="w-3.5 h-3.5" />
        </button>
      </div>

      <div class="p-4 flex flex-col justify-between flex-1 space-y-3">
        <div>
          <span class="text-[10px] uppercase tracking-widest text-teal-700 font-bold block mb-1">
            {__props.product.category || 'General'}
          </span>
          <h4 class="text-xs font-bold text-slate-900 line-clamp-2 leading-relaxed group-hover:text-teal-600 transition-colors" title={__props.product.title}>
            {__props.product.title}
          </h4>
          <span class="font-mono text-[10px] text-slate-400 block mt-1">
            SKU: {__props.product.sku}
          </span>
        </div>

        <div class="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div class="flex flex-col font-mono">
            <span class="text-sm font-extrabold text-slate-900">{formatCurrency(__props.product.price)}</span>
            {__props.product.originalPrice && __props.product.originalPrice > __props.product.price && <span class="text-[10px] text-slate-400 line-through">{formatCurrency(__props.product.originalPrice)}</span>}
          </div>

          <button onClick={handleAdd} disabled={added()} class={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs ${added() ? 'bg-emerald-600 text-white' : 'bg-teal-600 hover:bg-teal-500 text-white active:scale-95'}`}>
            {added() ? <>
                <Check class="w-3.5 h-3.5 stroke-[3]" /> Added
              </> : <>
                <ShoppingBag class="w-3.5 h-3.5" /> Move to Cart
              </>}
          </button>
        </div>
      </div>
    </div>;
};
