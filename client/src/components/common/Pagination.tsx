import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-solid";
import { Button } from "./Button";
import { PageJumpForm } from "./PageJumpForm";
import { getPageNumbers } from "../../utils/pagination";
import { mergeProps, ParentComponent, Show } from "solid-js";
export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (newPage: number) => void;
  totalCount?: number;
  pageSize?: number;
  pageSizeOptions?: number[];
  onPageSizeChange?: (newSize: number) => void;
  className?: string;
  showJump?: boolean;
}
export const Pagination: ParentComponent<PaginationProps> = __props => {
  const __propsWithDefaults = mergeProps({
    className: '',
    showJump: true
  } as const, __props);
  const pageNumbers = () => getPageNumbers(__propsWithDefaults.page, __propsWithDefaults.totalPages);
  const startItem = () => __propsWithDefaults.pageSize ? (__propsWithDefaults.page - 1) * __propsWithDefaults.pageSize + 1 : undefined;
  const endItem = () => __propsWithDefaults.pageSize && __propsWithDefaults.totalCount ? Math.min(__propsWithDefaults.page * __propsWithDefaults.pageSize, __propsWithDefaults.totalCount) : undefined;
  return <Show when={__propsWithDefaults.totalPages > 1 || (__propsWithDefaults.totalCount || 0) > 0}><div class={`flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-200 text-xs font-medium text-slate-700 ${__propsWithDefaults.className}`}>
      <div class="flex items-center gap-3 text-slate-500">
        {__propsWithDefaults.totalCount !== undefined && startItem() !== undefined && endItem() !== undefined && <span>
            Showing <strong class="text-slate-900">{startItem()}</strong> -{' '}
            <strong class="text-slate-900">{endItem()}</strong> of{' '}
            <strong class="text-slate-900">{__propsWithDefaults.totalCount.toLocaleString()}</strong> items
          </span>}

        {__propsWithDefaults.pageSizeOptions && __propsWithDefaults.onPageSizeChange && __propsWithDefaults.pageSize && <div class="flex items-center gap-1.5 ml-2">
            <span>Show:</span>
            <select value={__propsWithDefaults.pageSize} onChange={e => __propsWithDefaults.onPageSizeChange!(Number(e.target.value))} class="bg-white border border-slate-300 rounded-lg px-2 py-1 text-slate-800 text-xs font-semibold focus:outline-none focus:border-teal-600">
              {__propsWithDefaults.pageSizeOptions.map(opt => <option value={opt}>
                  {opt}
                </option>)}
            </select>
          </div>}
      </div>

      <div class="flex items-center gap-1.5">
        <Button variant="outline" size="sm" disabled={__propsWithDefaults.page <= 1} onClick={() => {
        __propsWithDefaults.onPageChange(1);
        window.scrollTo({
          top: 0,
          behavior: 'smooth'
        });
      }} title="First Page" className="h-8 w-8 p-0">
          <ChevronsLeft class="w-4 h-4" />
        </Button>
        <Button variant="outline" size="sm" disabled={__propsWithDefaults.page <= 1} onClick={() => {
        __propsWithDefaults.onPageChange(Math.max(1, __propsWithDefaults.page - 1));
        window.scrollTo({
          top: 0,
          behavior: 'smooth'
        });
      }} className="h-8 px-2.5">
          <ChevronLeft class="w-4 h-4 mr-1" />
          Previous
        </Button>

        <div class="hidden md:flex items-center gap-1">
          {pageNumbers().map((pNum, idx) => typeof pNum === 'number' ? <button onClick={() => {
          __propsWithDefaults.onPageChange(pNum);
          window.scrollTo({
            top: 0,
            behavior: 'smooth'
          });
        }} class={`w-8 h-8 rounded-lg font-bold text-xs transition-colors ${__propsWithDefaults.page === pNum ? 'bg-teal-700 text-white shadow-sm' : 'text-slate-700 hover:bg-slate-100 border border-slate-200'}`}>
                {pNum}
              </button> : <span class="px-1 text-slate-400">
                {pNum}
              </span>)}
        </div>

        <Button variant="outline" size="sm" disabled={__propsWithDefaults.page >= __propsWithDefaults.totalPages} onClick={() => {
        __propsWithDefaults.onPageChange(Math.min(__propsWithDefaults.totalPages, __propsWithDefaults.page + 1));
        window.scrollTo({
          top: 0,
          behavior: 'smooth'
        });
      }} className="h-8 px-2.5">
          Next
          <ChevronRight class="w-4 h-4 ml-1" />
        </Button>
        <Button variant="outline" size="sm" disabled={__propsWithDefaults.page >= __propsWithDefaults.totalPages} onClick={() => {
        __propsWithDefaults.onPageChange(__propsWithDefaults.totalPages);
        window.scrollTo({
          top: 0,
          behavior: 'smooth'
        });
      }} title="Last Page" className="h-8 w-8 p-0">
          <ChevronsRight class="w-4 h-4" />
        </Button>

        {__propsWithDefaults.showJump && __propsWithDefaults.totalPages > 1 && <PageJumpForm page={__propsWithDefaults.page} totalPages={__propsWithDefaults.totalPages} onPageChange={__propsWithDefaults.onPageChange} />}
      </div>
    </div></Show>;
};
