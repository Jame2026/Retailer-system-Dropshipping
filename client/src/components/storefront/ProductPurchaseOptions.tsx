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
  const purchaseDisabled = loadingVariants || isOutOfStock;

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
                  {group.name}: <span className="text-primary-dark">{activeValue || 'Select'}</span>
                </p>
                <div className={`flex flex-wrap gap-2 ${compact ? 'max-h-28 overflow-y-auto pr-1' : ''}`}>
                  {group.values.map((choice) => {
                    const active = activeValue === choice.value;
                    const inStock = isAttributeChoiceInStock(variants, selectedVariant, group.name, choice.value);
                    return (
                      <button key={choice.value} type="button" disabled={!inStock} title={!inStock ? "Out of stock for the current selection" : undefined}
                        onClick={() => { const m = pickMatchingVariant(variants, selectedVariant, group.name, choice.value); if (m) onSelectVariant(m); }}
                        className={`inline-flex items-center gap-1.5 rounded-lg text-xs font-medium border transition-colors ${isSize ? 'min-w-[2.5rem] justify-center px-3 py-1.5' : 'px-3 py-1.5'} ${
                          !inStock ? 'border-slate-200 bg-slate-50 text-slate-600 line-through opacity-60 cursor-not-allowed'
                          : active ? 'border-primary bg-primary-tint text-primary-dark'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-primary'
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
            Option: <span className="text-primary-dark">{selectedVariant?.name || 'Select'}</span>
          </p>
          <div className={`flex flex-wrap gap-2 ${compact ? 'max-h-24 overflow-y-auto pr-1' : ''}`}>
            {variants.map((v) => (
              <button key={v.vid} type="button" disabled={typeof v.inventory === 'number' && v.inventory <= 0} onClick={() => onSelectVariant(v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  selectedVariant?.vid === v.vid ? 'border-primary bg-primary-tint text-primary-dark' : v.inventory !== undefined && v.inventory <= 0 ? 'border-slate-200 bg-slate-50 text-slate-500 line-through cursor-not-allowed' : 'border-slate-200 bg-white text-slate-700 hover:border-primary'
                }`}>
                {v.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="space-y-2.5">
        <QuantityStockBar quantity={quantity} onChangeQuantity={onChangeQuantity} stockCount={stockCount} unitPrice={unitPrice} loading={loadingVariants} />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={purchaseDisabled} onClick={() => onAddToCart(false)}
            className="py-3 rounded-full border-2 border-primary text-primary-dark hover:bg-primary-tint font-bold text-sm flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
            {loadingVariants ? 'Loading options...' : isOutOfStock ? 'Out of Stock' : added ? <><Check className="w-4 h-4" /> Added</> : <><ShoppingBag className="w-4 h-4" /> Add to Cart</>}
          </button>
          <button type="button" disabled={purchaseDisabled} onClick={() => onAddToCart(true)}
            className="py-3 rounded-full bg-primary hover:bg-primary-dark text-white font-bold text-sm shadow-md hover:shadow-lg flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
            <Zap className="w-4 h-4" /> {loadingVariants ? "Loading..." : "Order Now"}
          </button>
        </div>
      </div>
    </div>
  );
};
