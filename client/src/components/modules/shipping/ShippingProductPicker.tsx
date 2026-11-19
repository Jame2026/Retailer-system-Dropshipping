import { Package, ExternalLink } from "lucide-solid";
import { catalogService } from "../../../services/catalogService";
import { SkuMapping } from "../../../types/catalog.types";
import { createEffect, createSignal, ParentComponent } from "solid-js";
export interface SelectedProductInfo {
  vid?: string;
  pid?: string;
  sku?: string;
  name: string;
  cost: number;
  image?: string;
}
const DEFAULT_PRESETS: SelectedProductInfo[] = [{
  name: 'RGB Atmosphere Lamp (Variant 2610300340461623900)',
  vid: '2610300340461623900',
  cost: 8.5,
  image: 'https://oss-cf.cjdropshipping.com/product/2026/10/30/04/dec8e179-db12-4ac9-9753-2ea7722ff30d.jpg'
}, {
  name: 'Sleep Soothing Patch (PID 2610300451011619800)',
  pid: '2610300451011619800',
  cost: 2.76,
  image: 'https://oss-cf.cjdropshipping.com/product/2026/10/30/04/aed40b05-4aa7-485b-a654-a6fec369bbba.jpg'
}, {
  name: 'Ice-feeling Soothing Ball (PID 2610300455231611400)',
  pid: '2610300455231611400',
  cost: 1.83,
  image: 'https://oss-cf.cjdropshipping.com/product/2026/10/30/04/b896acf1-8a12-4200-8194-a4719c775c99.jpg'
}];
interface ShippingProductPickerProps {
  selectedProduct: SelectedProductInfo;
  onProductChange: (product: SelectedProductInfo) => void;
  customVid: string;
  onCustomVidChange: (vid: string) => void;
}
export const ShippingProductPicker: ParentComponent<ShippingProductPickerProps> = __props => {
  const [catalogItems, setCatalogItems] = createSignal<SkuMapping[]>([]);
  const [mode, setMode] = createSignal<'catalog' | 'custom'>('catalog');
  createEffect(() => {
    catalogService.getMappings(1, 20).then(res => {
      if (res?.items && res.items.length > 0) {
        setCatalogItems(res.items);
      }
    }).catch(() => {});
  });
  const handleSelectChange = (value: string) => {
    if (value === '__custom__') {
      setMode('custom');
      return;
    }
    setMode('catalog');
    const matchedPreset = DEFAULT_PRESETS.find(p => (p.vid || p.pid) === value);
    if (matchedPreset) {
      __props.onProductChange(matchedPreset);
      return;
    }
    const matchedCatalog = catalogItems().find(c => (c.primarySupplierVid || c.primarySupplierPid || c.id) === value);
    if (matchedCatalog) {
      __props.onProductChange({
        vid: matchedCatalog.primarySupplierVid || undefined,
        pid: matchedCatalog.primarySupplierPid || matchedCatalog.id,
        sku: matchedCatalog.primarySupplierSku || matchedCatalog.storeSku,
        name: matchedCatalog.productName,
        cost: matchedCatalog.primaryCostPrice || 5.0,
        image: matchedCatalog.productImage || undefined
      });
    }
  };
  const selectedValue = mode() === 'custom' ? '__custom__' : __props.selectedProduct.vid || __props.selectedProduct.pid || DEFAULT_PRESETS[0].vid;
  return <div class="space-y-3">
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">
          Select Product to Ship
        </label>
        <select value={selectedValue} onChange={e => handleSelectChange(e.target.value)} class="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-xs text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs font-medium">
          <optgroup label="🌟 Popular Preset Products">
            {DEFAULT_PRESETS.map(p => <option value={p.vid || p.pid}>
                {p.name.length > 45 ? `${p.name.substring(0, 45)}...` : p.name}
              </option>)}
          </optgroup>
          {catalogItems().length > 0 && <optgroup label="📦 Store Catalog Mappings">
              {catalogItems().map(item => <option value={item.primarySupplierVid || item.primarySupplierPid || item.id}>
                  {item.productName.length > 45 ? `${item.productName.substring(0, 45)}...` : item.productName} (${(item.primaryCostPrice || 0).toFixed(2)})
                </option>)}
            </optgroup>}
          <optgroup label="⚙️ Custom Variant ID">
            <option value="__custom__">Custom CJ Variant ID / SPU...</option>
          </optgroup>
        </select>
      </div>

      {mode() === 'custom' && <div>
          <label class="block text-[11px] font-semibold text-slate-600 mb-1">Enter CJ Variant ID (VID)</label>
          <input type="text" placeholder="e.g. 2610300340461623900" value={__props.customVid} onChange={e => {
        __props.onCustomVidChange(e.target.value);
        __props.onProductChange({
          vid: e.target.value,
          name: `Custom Item (${e.target.value.substring(0, 10)}...)`,
          cost: 5.0
        });
      }} class="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:border-teal-600 shadow-2xs font-mono" />
        </div>}

      {/* Selected product preview card */}
      <div class="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-3">
        {__props.selectedProduct.image ? <img src={__props.selectedProduct.image} alt={__props.selectedProduct.name} class="w-11 h-11 object-cover rounded-lg border border-slate-200 shrink-0 bg-white" /> : <div class="w-11 h-11 rounded-lg bg-teal-100/50 text-teal-700 flex items-center justify-center shrink-0">
            <Package class="w-5 h-5" />
          </div>}
        <div class="min-w-0 flex-1">
          <span class="text-xs font-bold text-slate-900 block truncate" title={__props.selectedProduct.name}>
            {__props.selectedProduct.name}
          </span>
          <span class="text-[11px] text-slate-500 block">
            Base Cost: <strong class="text-teal-700 font-mono font-bold">${__props.selectedProduct.cost.toFixed(2)} USD</strong>
          </span>
        </div>
      </div>
    </div>;
};
