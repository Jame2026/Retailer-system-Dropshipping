import { Show, type ParentComponent } from 'solid-js';
import { ProductCard, ProductItem } from './ProductCard';
import { ProductGridSkeleton } from '../common/ProductGridSkeleton';
import { EmptyState } from '../common/EmptyState';
import { ErrorState } from '../common/ErrorState';

export interface CatalogProductSectionProps {
  loading: boolean;
  isRefreshing: boolean;
  error: string | null;
  products: ProductItem[];
  viewMode: 'grid' | 'list';
  pageSize: number;
  onRetry: () => void;
  onResetFilters: () => void;
}

export const CatalogProductSection: ParentComponent<CatalogProductSectionProps> = (props) => {
  return (
    <Show
      when={!props.loading || props.products.length > 0}
      fallback={<ProductGridSkeleton count={props.pageSize > 12 ? 12 : props.pageSize} viewMode={props.viewMode} />}
    >
      <Show
        when={props.products.length > 0}
        fallback={
          <Show
            when={props.error}
            fallback={<EmptyState title="No products found" description="Try changing your search keywords or price filters." actionText="Reset Filters" onAction={props.onResetFilters} />}
          >
            <ErrorState variant="card" title="Unable to Load Catalog" message={props.error || ''} onRetry={props.onRetry} />
          </Show>
        }
      >
        <div class={`transition-opacity duration-200 ${props.isRefreshing ? 'opacity-60' : 'opacity-100'} ${props.viewMode === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6' : 'flex flex-col gap-4'}`}>
          {props.products.map((product) => <ProductCard product={product} viewMode={props.viewMode} />)}
        </div>
      </Show>
    </Show>
  );
};
