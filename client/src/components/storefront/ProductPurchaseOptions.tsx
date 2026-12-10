import React from 'react';
import { Check, ShoppingBag, Zap } from 'lucide-react';
import { ProductVariantOption } from './ProductCard.js';
import { QuantityStockBar } from './QuantityStockBar.js';
import {
  extractAttributeGroups, getVariantAttrs,
  isAttributeChoiceInStock, pickMatchingVariant,
} from '../../utils/variantAttributes.js';

export interface ProductPurchaseOptionsProps {
  variants?: ProductVariantOption[];
  selectedVariant: ProductVariantOption | null;
  onSelectVariant: (variant: ProductVariantOption) => void;
  quantity: number;
  onChangeQuantity: (qty: number) => void;
  unitPrice: number;
  loadingVariants?: boolean;
  added?: boolean;
  onAddToCart: (openDrawer: boolean) => void;
  compact?: boolean;
}

export const ProductPurchaseOptions: React.FC<ProductPurchaseOptionsProps> = ({
  variants = [], selectedVariant, onSelectVariant, quantity, onChangeQuantity,
  unitPrice, loadingVariants = false, added = false, onAddToCart, compact = false,
}) => {
  const groups = extractAttributeGroups(variants);
  const selectedAttrs = selectedVariant ? getVariantAttrs(selectedVariant) : {};
  const stockCount = selectedVariant?.inventory;
  const isOutOfStock = stockCount !== undefined && stockCount <= 0;

  return (
    <div className="space-y-4">
      {loadingVariants ? (
        <div className="flex gap-2">
          {[1,2,3].map((n) => <div key={n} className="h-8 w-16 bg-slate-100 rounded-lg animate-pulse" />)}
        </div>
      ) : groups.length > 0 ? (
        <div className="space-y-3">
          {groups.map((group) => {
            const activeValue = selectedAttrs[group.name] || '';
            const isColor = group.name === 'Color';
            const isSize = group.name === 'Size';
            return (
              <div key={group.name} className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-700">
                  {group.name}: <span className="text-[#0a6b61]">{activeValue || 'Select'}</span>
                </p>
                <div className={`flex flex-wrap gap-2 ${compact ? 'max-h-28 overflow-y-auto pr-1' : ''}`}>
                  {group.values.map((choice) => {
                    const active = activeValue === choice.value;
                    const inStock = isAttributeChoiceInStock(variants, selectedVariant, group.name, choice.value);
                    return (
                      <button key={choice.value} type="button"
                        disabled={!inStock}
                        aria-pressed={active}
                        onClick={() => { const m = pickMatchingVariant(variants, selectedVariant, group.name, choice.value); if (m) onSelectVariant(m); }}
                        className={`inline-flex items-center gap-1.5 rounded-lg text-xs font-medium border transition-colors ${isSize ? 'min-w-[2.5rem] justify-center px-3 py-1.5' : 'px-3 py-1.5'} ${
                          active ? 'border-[#0E8478] bg-[#f0faf9] text-[#0a6b61]'
                          : inStock ? 'border-slate-200 bg-white text-slate-700 hover:border-[#0E8478]'
                          : 'border-slate-200 bg-slate-50 text-slate-600 line-through opacity-60'
                        }`}>
                        {isColor && choice.swatch && <span className="w-3.5 h-3.5 rounded-full border border-slate-300 shrink-0" style={{ backgroundColor: choice.swatch }} />}
                        {isColor && choice.image && !choice.swatch && <img src={choice.image} alt="" className="w-4 h-4 rounded-full object-cover border border-slate-200 shrink-0" />}
                        <span>{choice.value}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : variants.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-700">
            Option: <span className="text-[#0a6b61]">{selectedVariant?.name || 'Select'}</span>
          </p>
          <div className={`flex flex-wrap gap-2 ${compact ? 'max-h-24 overflow-y-auto pr-1' : ''}`}>
            {variants.map((v) => (
              <button key={v.vid} type="button" disabled={v.inventory !== undefined && v.inventory <= 0}
                aria-pressed={selectedVariant?.vid === v.vid}
                onClick={() => onSelectVariant(v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  selectedVariant?.vid === v.vid ? 'border-[#0E8478] bg-[#f0faf9] text-[#0a6b61]' : 'border-slate-200 bg-white text-slate-700 hover:border-[#0E8478]'
                }`}>
                {v.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="space-y-2.5">
        <QuantityStockBar quantity={quantity} onChangeQuantity={onChangeQuantity} stockCount={stockCount} unitPrice={unitPrice} />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={isOutOfStock} onClick={() => onAddToCart(false)}
            className="py-3 rounded-xl border border-[#0E8478] text-[#0a6b61] hover:bg-[#f0faf9] font-semibold text-sm flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
            {isOutOfStock ? 'Out of Stock' : added ? <><Check className="w-4 h-4" /> Added</> : <><ShoppingBag className="w-4 h-4" /> Add to Cart</>}
          </button>
          <button type="button" disabled={isOutOfStock} onClick={() => onAddToCart(true)}
            className="py-3 rounded-xl bg-[#0E8478] hover:bg-[#0a6b61] text-white font-semibold text-sm flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
            <Zap className="w-4 h-4" /> Order Now
          </button>
        </div>
      </div>
    </div>
  );
};
