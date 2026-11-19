import { useCart } from "../../context/CartContext";
import { useSavedProducts } from "../../context/SavedProductsContext";
import { formatCurrency } from "../../utils/formatCurrency";
import { ShoppingBag, Eye, Heart, Check } from "lucide-solid";
import { mergeProps, createSignal, createEffect, ParentComponent, Show } from "solid-js";
export interface ProductItem {
  id: string;
  sku: string;
  title: string;
  price: number;
  originalPrice?: number;
  image: string;
  tag?: string;
  category: string;
  rating?: number;
}
export interface ProductCardProps {
  product: ProductItem;
  viewMode?: 'grid' | 'list';
}
function getTagBadgeClass(tag?: string) {
  if (!tag) return '';
  if (tag.includes('Trending')) return 'bg-gradient-to-r from-amber-500 to-rose-500 text-white';
  if (tag.includes('Popular')) return 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white';
  if (tag === 'SALE') return 'bg-emerald-600 text-white';
  return 'bg-teal-700 text-white';
}
export const ProductCard: ParentComponent<ProductCardProps> = __props => {
  const __propsWithDefaults = mergeProps({
    viewMode: 'grid'
  } as const, __props);
  const {
    addToCart
  } = useCart();
  const {
    isProductSaved,
    toggleSaveProduct
  } = useSavedProducts();
  const [added, setAdded] = createSignal(false);
  const [imgSrc, setImgSrc] = createSignal(__propsWithDefaults.product.image);
  createEffect(() => {
    setImgSrc(__propsWithDefaults.product.image);
  });
  const handleAdd = () => {
    addToCart(__propsWithDefaults.product, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };
  const isSaved = () => isProductSaved(__propsWithDefaults.product.id || __propsWithDefaults.product.sku);
  const listView = <div class="group bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col sm:flex-row items-center gap-5 p-4 text-slate-800">
        <div class="relative w-full sm:w-44 h-44 rounded-xl overflow-hidden bg-slate-100 shrink-0">
          {__propsWithDefaults.product.tag && <span class={`absolute top-2.5 left-2.5 z-10 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-md shadow ${getTagBadgeClass(__propsWithDefaults.product.tag)}`}>
              {__propsWithDefaults.product.tag}
            </span>}
          <img src={imgSrc()} alt={__propsWithDefaults.product.title} onError={() => setImgSrc('https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80')} loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        </div>

        <div class="flex-1 min-w-0 w-full flex flex-col justify-between h-full py-1">
          <div>
            <span class="text-[11px] uppercase tracking-widest text-teal-700 font-bold">{__propsWithDefaults.product.category}</span>
            <h4 class="text-base font-bold text-slate-900 mt-1 group-hover:text-teal-600 transition-colors">{__propsWithDefaults.product.title}</h4>
            <p class="text-xs text-slate-500 mt-1 font-mono">SKU: {__propsWithDefaults.product.sku}</p>
          </div>

          <div class="flex items-center justify-between gap-4 mt-4 pt-3 border-t border-slate-100">
            <div class="flex items-baseline gap-2 font-mono">
              <span class="text-lg font-black text-slate-900">{formatCurrency(__propsWithDefaults.product.price)}</span>
              {__propsWithDefaults.product.originalPrice && __propsWithDefaults.product.originalPrice > __propsWithDefaults.product.price && <span class="text-xs text-slate-400 line-through">{formatCurrency(__propsWithDefaults.product.originalPrice)}</span>}
            </div>

            <div class="flex items-center gap-2">
              <button type="button" onClick={() => toggleSaveProduct(__propsWithDefaults.product)} class={`p-2 rounded-xl transition-all shadow-sm border ${isSaved() ? 'bg-rose-50 border-rose-200 text-rose-600' : 'bg-slate-50 border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50'}`} title={isSaved() ? 'Saved to favorites' : 'Save product'}>
                <Heart class={`w-4 h-4 ${isSaved() ? 'fill-rose-500 text-rose-500' : ''}`} />
              </button>
              <button onClick={handleAdd} disabled={added()} class={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm ${added() ? 'bg-emerald-600 text-white' : 'bg-teal-600 hover:bg-teal-500 text-white active:scale-95'}`}>
                {added() ? <><Check class="w-4 h-4 stroke-[3]" /> Added</> : <><ShoppingBag class="w-3.5 h-3.5" /> Add to Cart</>}
              </button>
            </div>
          </div>
        </div>
      </div>;
  return <Show when={__propsWithDefaults.viewMode !== 'list'} fallback={listView}><div class="group bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col justify-between text-slate-800">
      <div class="relative aspect-square w-full bg-slate-100 overflow-hidden">
        <button type="button" onClick={e => {
        e.stopPropagation();
        toggleSaveProduct(__propsWithDefaults.product);
      }} class={`absolute top-2.5 left-2.5 z-10 p-2 rounded-full shadow-md transition-all ${isSaved() ? 'bg-rose-500 text-white ring-2 ring-rose-200 shadow-rose-300/50' : 'bg-white/90 backdrop-blur text-slate-500 hover:text-rose-600 hover:bg-white'}`} title={isSaved() ? 'Remove from saved' : 'Save product'}>
          <Heart class={`w-3.5 h-3.5 ${isSaved() ? 'fill-white stroke-white' : ''}`} />
        </button>

        {__propsWithDefaults.product.tag && <div class="absolute top-2.5 right-2.5 z-10">
            <span class={`px-2 py-0.5 text-[9px] font-black uppercase tracking-wider rounded shadow-sm ${getTagBadgeClass(__propsWithDefaults.product.tag)}`}>
              {__propsWithDefaults.product.tag}
            </span>
          </div>}

        <img src={imgSrc()} alt={__propsWithDefaults.product.title} onError={() => setImgSrc('https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80')} class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />

        <div class="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center pointer-events-none">
          <div class="flex items-center gap-2 pointer-events-auto">
            <button onClick={() => alert(`Quick view: ${__propsWithDefaults.product.title}`)} class="w-9 h-9 rounded-full bg-white text-slate-800 shadow-md flex items-center justify-center hover:bg-teal-600 hover:text-white transition-colors" title="Quick View">
              <Eye class="w-4 h-4" />
            </button>
            <button onClick={() => toggleSaveProduct(__propsWithDefaults.product)} class={`w-9 h-9 rounded-full shadow-md flex items-center justify-center transition-colors ${isSaved() ? 'bg-rose-600 text-white' : 'bg-white text-slate-800 hover:bg-rose-600 hover:text-white'}`} title={isSaved() ? 'Remove from Saved' : 'Save to Wishlist'}>
              <Heart class={`w-4 h-4 ${isSaved() ? 'fill-white' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      <div class="p-4 flex flex-col justify-between flex-1">
        <div>
          <span class="text-[10px] uppercase tracking-widest text-teal-700 font-bold block mb-1">{__propsWithDefaults.product.category}</span>
          <h4 class="text-xs font-bold text-slate-900 line-clamp-2 leading-relaxed group-hover:text-teal-600 transition-colors" title={__propsWithDefaults.product.title}>
            {__propsWithDefaults.product.title}
          </h4>
        </div>

        <div class="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
          <div class="flex flex-col font-mono">
            <span class="text-sm font-black text-slate-900">{formatCurrency(__propsWithDefaults.product.price)}</span>
            {__propsWithDefaults.product.originalPrice && __propsWithDefaults.product.originalPrice > __propsWithDefaults.product.price && <span class="text-[10px] text-slate-400 line-through">{formatCurrency(__propsWithDefaults.product.originalPrice)}</span>}
          </div>

          <button onClick={handleAdd} disabled={added()} class={`p-2 rounded-xl transition-all shadow-sm ${added() ? 'bg-emerald-600 text-white' : 'bg-slate-100 hover:bg-teal-600 text-slate-700 hover:text-white active:scale-95'}`} title="Add to cart">
            {added() ? <Check class="w-4 h-4 stroke-[3]" /> : <ShoppingBag class="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div></Show>;
};
