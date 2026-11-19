import { createMemo, type ParentComponent } from 'solid-js';
import { FALLBACK_CJ_CATEGORIES } from '../../config/constants';
export interface CatalogBreadcrumbBarProps {
  categoryOrTag?: string | null;
  isRefreshing?: boolean;
}
export const CatalogBreadcrumbBar: ParentComponent<CatalogBreadcrumbBarProps> = props => {
  const resolvedName = createMemo(() => {
    const category = props.categoryOrTag;
    if (!category) return 'All Products';
    const found = FALLBACK_CJ_CATEGORIES.find(item => item.categoryId.toLowerCase() === category.toLowerCase());
    return found ? found.categoryName : category;
  });
  return <div class="flex items-center justify-between">
      <div class="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
        <span>Home</span>
        <span>›</span>
        <span class="text-teal-700">{resolvedName()}</span>
      </div>
    </div>;
};
