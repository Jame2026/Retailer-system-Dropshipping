import { LayoutGrid, List } from "lucide-solid";
import { ParentComponent } from "solid-js";
export interface CatalogToolbarProps {
  viewMode: 'grid' | 'list';
  onViewModeChange: (mode: 'grid' | 'list') => void;
  totalCount: number;
  page: number;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  sortBy: string;
  onSortByChange: (sort: string) => void;
}
export const CatalogToolbar: ParentComponent<CatalogToolbarProps> = __props => {
  const startItem = (__props.page - 1) * __props.pageSize + 1;
  const endItem = Math.min(__props.page * __props.pageSize, __props.totalCount);
  return <div class="bg-white p-3.5 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs font-semibold text-slate-700 shadow-sm">
      <div class="flex items-center gap-2">
        <button onClick={() => __props.onViewModeChange('grid')} class={`p-1.5 rounded-lg border transition-colors ${__props.viewMode === 'grid' ? 'bg-teal-600 text-white border-teal-600' : 'border-slate-300 text-slate-500 hover:bg-slate-100'}`} title="Grid View" aria-label="Grid View">
          <LayoutGrid class="w-4 h-4" />
        </button>
        <button onClick={() => __props.onViewModeChange('list')} class={`p-1.5 rounded-lg border transition-colors ${__props.viewMode === 'list' ? 'bg-teal-600 text-white border-teal-600' : 'border-slate-300 text-slate-500 hover:bg-slate-100'}`} title="List View" aria-label="List View">
          <List class="w-4 h-4" />
        </button>
        <span class="text-slate-500 ml-2">
          {__props.totalCount > 0 ? <>
              Showing <strong class="text-slate-900">{startItem}</strong> -{' '}
              <strong class="text-slate-900">{endItem}</strong> of{' '}
              <strong class="text-slate-900">{__props.totalCount.toLocaleString()}</strong> items
            </> : <>Showing 0 items</>}
        </span>
      </div>

      <div class="flex items-center gap-4">
        <div class="flex items-center gap-2">
          <span class="text-slate-500">Show:</span>
          <select value={__props.pageSize} onChange={e => __props.onPageSizeChange(Number(e.target.value))} class="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1 text-slate-800 focus:outline-none focus:border-teal-600 cursor-pointer">
            <option value={12}>12</option>
            <option value={24}>24</option>
            <option value={48}>48</option>
          </select>
        </div>

        <div class="flex items-center gap-2">
          <span class="text-slate-500">Sort By:</span>
          <select value={__props.sortBy} onChange={e => __props.onSortByChange(e.target.value)} class="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1 text-slate-800 focus:outline-none focus:border-teal-600 cursor-pointer">
            <option value="featured">Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="newest">Newest Arrivals</option>
          </select>
        </div>
      </div>
    </div>;
};
