import { ParentComponent } from "solid-js";
export interface CategorySidebarProps {
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  maxPrice: number;
  onChangeMaxPrice: (price: number) => void;
  selectedBrand: string;
  onSelectBrand: (brand: string) => void;
  onResetFilters: () => void;
  categoriesList?: Array<{
    name: string;
    count: number;
    id?: string;
  }>;
  brandsList?: Array<{
    name: string;
    count: number;
  }>;
}
export const CategorySidebar: ParentComponent<CategorySidebarProps> = __props => {
  const defaultCategories = [{
    name: 'All Categories',
    count: 0,
    id: ''
  }, {
    name: "Women's Clothing",
    count: 0,
    id: '2FE8A083-5E7B-4179-896D-561EA116F730'
  }, {
    name: "Men's Clothing",
    count: 0,
    id: 'B8302697-CF47-4211-9BD0-DFE8995AEB30'
  }, {
    name: 'Jewelry & Watches',
    count: 0,
    id: '2837816E-2FEA-4455-845C-6F40C6D70D1E'
  }, {
    name: 'Bags & Shoes',
    count: 0,
    id: '2415A90C-5D7B-4CC7-BA8C-C0949F9FF5D8'
  }, {
    name: 'Consumer Electronics',
    count: 0,
    id: 'D9E66BF8-4E81-4CAB-A425-AEDEC5FBFBF2'
  }, {
    name: 'Sports & Outdoors',
    count: 0,
    id: '4B397425-26C1-4D0E-B6D2-96B0B03689DB'
  }, {
    name: 'Home, Garden & Furniture',
    count: 0,
    id: '52FC6CA5-669B-4D0B-B1AC-415675931399'
  }, {
    name: 'Pet Supplies',
    count: 0,
    id: '2409110611570657700'
  }];
  const categories = __props.categoriesList && __props.categoriesList.length > 0 ? __props.categoriesList : defaultCategories;
  const brands = __props.brandsList || [];
  return <aside class="w-full lg:w-64 space-y-8 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm text-slate-800">
      <div class="bg-teal-700 text-white font-bold text-xs uppercase tracking-wider px-4 py-3 rounded-xl flex items-center justify-between shadow-xs">
        <span>Filters</span>
        <button onClick={__props.onResetFilters} class="text-[11px] text-teal-200 hover:text-white hover:underline font-semibold">
          Reset
        </button>
      </div>

      <div class="space-y-3">
        <h4 class="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2">
          Categories
        </h4>
        <ul class="space-y-2 text-xs">
          {categories.map(cat => {
          const isSelected = __props.selectedCategory === '' && cat.name === 'All Categories' || __props.selectedCategory === cat.name || Boolean(cat.id) && __props.selectedCategory === cat.id;
          return <li>
                <button onClick={() => __props.onSelectCategory(cat.name === 'All Categories' ? '' : cat.id || cat.name)} class={`w-full flex items-center justify-between py-1 transition-colors text-left ${isSelected ? 'text-teal-600 font-bold' : 'text-slate-600 hover:text-slate-900'}`}>
                  <span>› {cat.name}</span>
                  {cat.count > 0 && <span class="text-slate-400 font-mono text-[11px]">({cat.count})</span>}
                </button>
              </li>;
        })}
        </ul>
      </div>

      <div class="space-y-3">
        <div class="flex items-center justify-between border-b border-slate-100 pb-2">
          <h4 class="text-xs font-bold uppercase tracking-wider text-slate-900">Max Price</h4>
          <span class="text-xs font-mono font-bold text-teal-600">Up to ${__props.maxPrice}</span>
        </div>
        <div class="space-y-3 pt-1">
          <input type="range" min="10" max="300" step="5" value={__props.maxPrice} onChange={e => __props.onChangeMaxPrice(Number(e.target.value))} class="w-full accent-teal-500 cursor-pointer" />
        </div>
      </div>

      {brands.length > 0 && <div class="space-y-3">
          <h4 class="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2">
            Brand
          </h4>
          <ul class="space-y-2 text-xs">
            {brands.map(b => <li>
                <button onClick={() => __props.onSelectBrand(b.name === 'All Brands' ? '' : b.name)} class={`w-full flex items-center justify-between py-1 transition-colors text-left ${__props.selectedBrand === '' && b.name === 'All Brands' || __props.selectedBrand === b.name ? 'text-teal-600 font-bold' : 'text-slate-600 hover:text-slate-900'}`}>
                  <span>› {b.name}</span>
                  <span class="text-slate-400 font-mono text-[11px]">({b.count})</span>
                </button>
              </li>)}
          </ul>
        </div>}
    </aside>;
};
