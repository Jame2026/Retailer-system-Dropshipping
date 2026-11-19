import { CjProductCard } from "./CjProductCard";
import { ProductGridSkeleton } from "../../common/ProductGridSkeleton";
import { EmptyState } from "../../common/EmptyState";
import { ErrorState } from "../../common/ErrorState";
import { CjProductListItem } from "../../../types/catalog.types";
import { ParentComponent } from "solid-js";
export interface CjProductGridSectionProps {
  products: CjProductListItem[];
  loading: boolean;
  isRefreshing: boolean;
  error: string | null;
  pageSize: number;
  onOpenDetail: (pid: string) => void;
  onRetry: () => void;
  onResetFilters: () => void;
}
export const CjProductGridSection: ParentComponent<CjProductGridSectionProps> = __props => {
  const isCanceledMsg = __props.error && (__props.error === 'canceled' || __props.error.toLowerCase().includes('canceled'));
  const displayError = isCanceledMsg ? null : __props.error;
  return <>
      {displayError && __props.products.length > 0 && <ErrorState variant="banner" title="Notice" message={displayError} onRetry={__props.onRetry} />}

      {__props.loading && __props.products.length === 0 ? <ProductGridSkeleton count={__props.pageSize} compact /> : __props.products.length === 0 && displayError ? <ErrorState variant="card" title="Unable to Load Products" message={displayError} onRetry={__props.onRetry} /> : __props.products.length === 0 ? <EmptyState title="No products found" description="Try searching with a different keyword or selecting All Categories." actionText="Reset Filters" onAction={__props.onResetFilters} /> : <div class={`grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 transition-opacity duration-200 ${__props.isRefreshing ? 'opacity-60' : 'opacity-100'}`}>
          {__props.products.map(item => <CjProductCard product={item} onOpenDetail={__props.onOpenDetail} />)}
        </div>}
    </>;
};
