import { Search, Filter } from "lucide-solid";
import { Input } from "./Input";
import { Button } from "./Button";
import { mergeProps, ParentComponent } from "solid-js";
export interface SearchFilterBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (e?: Event) => void;
  onClear: () => void;
  placeholder?: string;
  pageSize?: number;
  pageSizeOptions?: number[];
  onPageSizeChange?: (size: number) => void;
  selectedCategory?: string;
  categories?: Array<{
    categoryId: string;
    categoryName: string;
  }>;
  onCategoryChange?: (categoryId: string) => void;
  className?: string;
}
export const SearchFilterBar: ParentComponent<SearchFilterBarProps> = __props => {
  const __propsWithDefaults = mergeProps({
    placeholder: 'Search products by title, SKU, or keyword...',
    className: ''
  } as const, __props);
  const handleSubmit = (e: Event) => {
    e.preventDefault();
    __propsWithDefaults.onSubmit(e);
  };
  return <div class={`flex flex-col sm:flex-row gap-2.5 ${__propsWithDefaults.className}`}>
      <form onSubmit={handleSubmit} class="flex gap-2 flex-1">
        <div class="relative flex-1">
          <Input placeholder={__propsWithDefaults.placeholder} value={__propsWithDefaults.value} onChange={e => __propsWithDefaults.onChange(e.target.value)} className="pl-9 bg-white border-slate-200 text-sm h-11" />
          <Search class="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
        </div>
        <Button type="submit" variant="primary" className="bg-teal-700 hover:bg-teal-800 text-white font-semibold px-5 h-11">
          Search
        </Button>
        {__propsWithDefaults.value && <Button type="button" variant="outline" className="h-11" onClick={__propsWithDefaults.onClear}>
            Clear
          </Button>}
      </form>

      <div class="flex items-center gap-2 self-end sm:self-auto flex-wrap">
        {__propsWithDefaults.categories && __propsWithDefaults.onCategoryChange && <div class="flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <Filter class="w-3.5 h-3.5 text-slate-400 hidden sm:inline" />
            <select value={__propsWithDefaults.selectedCategory || ''} onChange={e => __propsWithDefaults.onCategoryChange!(e.target.value)} class="bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-slate-800 focus:outline-none focus:border-teal-600 h-11 font-medium text-xs max-w-[190px]" aria-label="Filter products by category">
              <option value="">All Categories</option>
              {__propsWithDefaults.categories.filter(c => c.categoryId).map(c => <option value={c.categoryId}>
                  {c.categoryName}
                </option>)}
            </select>
          </div>}

        {__propsWithDefaults.pageSize && __propsWithDefaults.pageSizeOptions && __propsWithDefaults.onPageSizeChange && <div class="flex items-center gap-2 text-xs font-medium text-slate-600">
            <span>Show:</span>
            <select value={__propsWithDefaults.pageSize} onChange={e => __propsWithDefaults.onPageSizeChange!(Number(e.target.value))} class="bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-slate-800 focus:outline-none focus:border-teal-600 h-11 font-medium text-xs">
              {__propsWithDefaults.pageSizeOptions.map(opt => <option value={opt}>
                  {opt} / page
                </option>)}
            </select>
          </div>}
      </div>
    </div>;
};
