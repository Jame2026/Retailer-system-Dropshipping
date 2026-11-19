import { CjCategory } from "../../types/catalog.types";
import { mergeProps, ParentComponent, Show } from "solid-js";
export interface CategoryPillsProps {
  categories: CjCategory[] | Array<{
    categoryId: string;
    categoryName: string;
  }>;
  selectedCategory: string;
  onSelectCategory: (categoryId: string) => void;
  allLabel?: string;
  maxDisplay?: number;
  className?: string;
}
export const CategoryPills: ParentComponent<CategoryPillsProps> = __props => {
  const __propsWithDefaults = mergeProps({
    allLabel: 'All Categories',
    className: ''
  } as const, __props);
  const displayedCategories = () => __propsWithDefaults.maxDisplay ? __propsWithDefaults.categories.slice(0, __propsWithDefaults.maxDisplay) : __propsWithDefaults.categories;
  return <Show when={__propsWithDefaults.categories.length > 0}><div class={`flex items-center gap-2 overflow-x-auto pb-1.5 pt-1 text-xs no-scrollbar ${__propsWithDefaults.className}`} role="tablist" aria-label="Product categories">
      <button onClick={() => __propsWithDefaults.onSelectCategory('')} role="tab" aria-selected={__propsWithDefaults.selectedCategory === ''} class={`px-3 py-1.5 rounded-full font-medium transition-all whitespace-nowrap shrink-0 ${__propsWithDefaults.selectedCategory === '' ? 'bg-teal-700 text-white shadow-sm font-semibold' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
        {__propsWithDefaults.allLabel}
      </button>

      {displayedCategories().map(c => {
      const isSelected = __propsWithDefaults.selectedCategory === c.categoryId;
      return <button onClick={() => __propsWithDefaults.onSelectCategory(c.categoryId)} role="tab" aria-selected={isSelected} class={`px-3 py-1.5 rounded-full font-medium transition-all whitespace-nowrap shrink-0 ${isSelected ? 'bg-teal-700 text-white shadow-sm font-semibold' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
            {c.categoryName}
          </button>;
    })}
    </div></Show>;
};
