import { ParentComponent } from "solid-js";
export interface CatalogCountBannerProps {
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
export const CatalogCountBanner: ParentComponent<CatalogCountBannerProps> = __props => {
  return <div class="flex flex-wrap items-center justify-between text-xs text-slate-500 font-medium px-1">
      <div>
        {__props.totalCount > 0 ? <span>
            Showing <strong class="text-slate-900">{(__props.page - 1) * __props.pageSize + 1}</strong> -{' '}
            <strong class="text-slate-900">{Math.min(__props.page * __props.pageSize, __props.totalCount)}</strong> of{' '}
            <strong class="text-slate-900">{__props.totalCount.toLocaleString()}</strong> products
          </span> : <span>0 products found</span>}
      </div>
      <div class="text-teal-700 font-medium">
        <span>Page {__props.page} of {__props.totalPages}</span>
      </div>
    </div>;
};
