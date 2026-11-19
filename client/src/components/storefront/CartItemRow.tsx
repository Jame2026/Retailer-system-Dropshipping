import { formatCurrency } from "../../utils/formatCurrency";
import { Trash2, Plus, Minus } from "lucide-solid";
import { CartItem } from "../../context/CartContext";
import { ParentComponent } from "solid-js";
export interface CartItemRowProps {
  item: CartItem;
  onUpdateQuantity: (id: string, qty: number) => void;
  onRemove: (id: string) => void;
}
export const CartItemRow: ParentComponent<CartItemRowProps> = __props => {
  return <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3.5 shadow-sm">
      <img src={__props.item.image} alt={__props.item.title} class="w-16 h-16 rounded-xl object-contain bg-white border border-slate-200 p-1 shrink-0" />
      <div class="flex-1 min-w-0">
        <h4 class="text-xs font-bold text-slate-900 line-clamp-1">{__props.item.title}</h4>
        <p class="text-[11px] font-mono text-slate-500 mt-0.5">SKU: {__props.item.sku}</p>
        <p class="text-xs font-black text-teal-700 font-mono mt-1">
          {formatCurrency(__props.item.price)}
        </p>
      </div>
      <div class="flex flex-col items-end gap-2 shrink-0">
        <button onClick={() => __props.onRemove(__props.item.id)} class="text-slate-400 hover:text-rose-600 p-1" title="Remove item">
          <Trash2 class="w-3.5 h-3.5" />
        </button>
        <div class="flex items-center gap-2 bg-white border border-slate-300 rounded-lg px-2 py-0.5 text-xs font-mono">
          <button onClick={() => __props.onUpdateQuantity(__props.item.id, __props.item.quantity - 1)} class="text-slate-500 hover:text-slate-900" title="Decrease quantity">
            <Minus class="w-3 h-3" />
          </button>
          <span class="font-bold text-slate-800">{__props.item.quantity}</span>
          <button onClick={() => __props.onUpdateQuantity(__props.item.id, __props.item.quantity + 1)} class="text-slate-500 hover:text-slate-900" title="Increase quantity">
            <Plus class="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>;
};
