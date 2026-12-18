import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../common/Card.js';
import { Button } from '../../common/Button.js';
import { CheckCircle, Eye, Tag } from 'lucide-react';
import { formatCurrency } from '../../../utils/formatCurrency.js';
import { calculateRetailPrice } from '../../../utils/pricing.js';
import { FALLBACK_PRODUCT_IMAGE } from '../../../config/constants.js';
import { CjProductListItem } from '../../../types/catalog.types.js';

export interface CjProductCardProps {
  product: CjProductListItem;
  onOpenDetail: (id: string) => void;
  badgeText?: string;
  className?: string;
}

export const CjProductCard: React.FC<CjProductCardProps> = ({
  product, onOpenDetail, badgeText = 'Auto-Synced', className = '',
}) => {
  const productId = product.id || product.pid || '';
  const wholesaleCost = product.wholesaleCost ?? product.sellPrice ?? 10.0;
  const retailPrice = product.price ?? product.retailPrice ?? calculateRetailPrice(wholesaleCost);
  const imageUrl = product.image || product.productImage || FALLBACK_PRODUCT_IMAGE;
  const title = product.title || product.productName || 'Unnamed Product';
  const sku = product.sku || productId;

  return (
    <Card hoverEffect className={`flex flex-col justify-between p-3.5 border-slate-200 hover:border-primary/60 transition-all rounded-2xl group shadow-sm ${className}`}>
      <div className="space-y-2.5">
        <div
          className="h-44 rounded-xl overflow-hidden bg-slate-50 border border-slate-100 flex items-center justify-center p-2 relative cursor-pointer"
          onClick={() => onOpenDetail(productId)}
        >
          <img
            src={imageUrl} alt={title} loading="lazy"
            onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_PRODUCT_IMAGE; }}
            className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-200"
          />
          {product.tag && (
            <span className={`absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-bold shadow-sm ${
              product.tag.includes('Trending') ? 'bg-amber-600 text-white' : 'bg-primary text-on-primary'
            }`}>
              {product.tag}
            </span>
          )}
          {product.pid && (
            <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-white/90 border border-slate-200 text-[10px] font-mono font-bold text-slate-700 shadow-sm">
              PID: {String(product.pid).slice(-6)}
            </div>
          )}
        </div>

        <div>
          {product.category && (
            <span className="text-[10px] uppercase font-bold text-primary-dark tracking-wider block mb-1 truncate" title={product.category}>
              {product.category}
            </span>
          )}
          <h4 className="text-xs font-semibold text-slate-900 line-clamp-2 leading-relaxed cursor-pointer hover:text-primary-dark" onClick={() => onOpenDetail(productId)} title={title}>
            {title}
          </h4>

          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-base font-bold text-primary-dark font-mono">{formatCurrency(retailPrice)}</span>
            <span className="text-[11px] text-slate-400 font-mono">Cost: {formatCurrency(wholesaleCost)}</span>
          </div>
        </div>
      </div>

      <div className="pt-2.5 mt-2.5 border-t border-slate-100 flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1 text-[10px] font-semibold text-primary-dark bg-primary-tint border border-primary/20 px-2 py-1 rounded-lg shrink-0">
          <CheckCircle className="w-3 h-3" />
          <span>{badgeText}</span>
        </div>

        <div className="flex items-center gap-1">
          <Link
            to={`/admin/catalog?newSku=${encodeURIComponent(sku)}&name=${encodeURIComponent(title)}&cost=${wholesaleCost}&image=${encodeURIComponent(imageUrl)}`}
            title="Create custom SKU pricing rule"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-200 text-slate-600 hover:border-primary hover:text-primary-dark transition-colors"
          >
            <Tag className="w-3 h-3" /> Map
          </Link>
          <Button variant="outline" size="sm" className="text-xs h-7 px-2.5 text-slate-700 hover:text-primary-dark hover:border-primary" onClick={() => onOpenDetail(productId)}>
            <Eye className="w-3 h-3 mr-1" /> Details
          </Button>
        </div>
      </div>
    </Card>
  );
};
