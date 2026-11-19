import { Dialog } from "../../common/Dialog";
import { ProductDetailSkeleton } from "../../common/ProductDetailSkeleton";
import { Copy, Check } from "lucide-solid";
import { calculateRetailPrice } from "../../../utils/pricing";
import { FALLBACK_PRODUCT_IMAGE } from "../../../config/constants";
import { CjProductDetail } from "../../../types/catalog.types";
import { CjProductVariantsTable } from "./CjProductVariantsTable";
import { CjProductDetailInfo } from "./CjProductDetailInfo";
import { createSignal, ParentComponent, createEffect } from "solid-js";
export interface CjProductDetailDialogProps {
  isOpen: boolean;
  onClose: () => void;
  productDetail: CjProductDetail | null;
  isLoading: boolean;
}
export const CjProductDetailDialog: ParentComponent<CjProductDetailDialogProps> = __props => {
  const [selectedImage, setSelectedImage] = createSignal<string | null>(null);
  const [copiedKey, setCopiedKey] = createSignal<string | null>(null);
  createEffect(() => {
    setSelectedImage(null);
    setCopiedKey(null);
  });
  const activeImage = selectedImage() || __props.productDetail?.productImage || FALLBACK_PRODUCT_IMAGE;
  const sellPrice = __props.productDetail?.sellPrice || 10.0;
  const retailPrice = calculateRetailPrice(sellPrice);
  const mainSku = __props.productDetail?.productSku || __props.productDetail?.pid || '';
  const handleCopySku = async (sku: string, key = 'main') => {
    if (!sku) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(sku);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = sku;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey(curr => curr === key ? null : curr);
      }, 2000);
    } catch (err) {
      console.error('Failed to copy SKU', err);
    }
  };
  const dialogDescription = __props.productDetail ? <div class="flex items-center gap-1.5 flex-wrap">
      <span>CJ Dropshipping SKU:</span>
      <span class="font-mono font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded text-[11px]">
        {mainSku}
      </span>
      <button type="button" onClick={() => handleCopySku(mainSku, 'header')} class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-slate-100 hover:bg-teal-50 text-slate-600 hover:text-teal-700 border border-slate-200 transition-colors" title="Copy SKU" aria-label="Copy SKU">
        {copiedKey() === 'header' ? <>
            <Check class="w-3 h-3 text-emerald-600 stroke-[2.5]" />
            <span class="text-emerald-700 font-semibold">Copied!</span>
          </> : <>
            <Copy class="w-3 h-3" />
            <span>Copy</span>
          </>}
      </button>
    </div> : 'Loading specifications...';
  return <Dialog isOpen={__props.isOpen} onClose={__props.onClose} title={__props.productDetail ? __props.productDetail.productName : 'Product Details'} description={dialogDescription} maxWidth="2xl">
      {__props.isLoading || !__props.productDetail ? <ProductDetailSkeleton /> : <div class="space-y-6">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Gallery Preview */}
            <div class="space-y-3">
              <div class="h-64 rounded-xl overflow-hidden bg-slate-50 border border-slate-200 flex items-center justify-center p-2">
                <img src={activeImage} alt={__props.productDetail.productName} onError={e => {
              (e.target as HTMLImageElement).src = FALLBACK_PRODUCT_IMAGE;
            }} class="max-h-full max-w-full object-contain" />
              </div>

              {__props.productDetail.productImageSet && __props.productDetail.productImageSet.length > 0 && <div class="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {__props.productDetail.productImageSet.slice(0, 6).map((imgUrl, idx) => <button onClick={() => setSelectedImage(imgUrl)} class={`w-14 h-14 rounded-lg border overflow-hidden shrink-0 transition-all ${activeImage === imgUrl ? 'border-teal-600 ring-2 ring-teal-600/20' : 'border-slate-200 hover:border-teal-400'}`}>
                      <img src={imgUrl} alt="Thumbnail" onError={e => {
                (e.target as HTMLImageElement).src = FALLBACK_PRODUCT_IMAGE;
              }} class="w-full h-full object-cover" />
                    </button>)}
                </div>}
            </div>

            {/* Product Pricing & Metadata */}
            <CjProductDetailInfo productDetail={__props.productDetail} mainSku={mainSku} sellPrice={sellPrice} retailPrice={retailPrice} copiedKey={copiedKey()} onCopySku={handleCopySku} />
          </div>

          {/* Variants Table with SKU copy */}
          <CjProductVariantsTable variants={__props.productDetail.variants || []} basePrice={sellPrice} copiedKey={copiedKey()} onCopySku={handleCopySku} />
        </div>}
    </Dialog>;
};
