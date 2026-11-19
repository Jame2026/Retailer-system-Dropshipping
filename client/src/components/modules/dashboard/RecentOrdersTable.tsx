import { ArrowUpDown, RotateCcw, Plus } from "lucide-solid";
import { DashboardRow } from "./dashboard.types";
import { mergeProps, createSignal, ParentComponent } from "solid-js";
export interface RecentOrdersTableProps {
  rows: DashboardRow[];
  onActionClick: (row: DashboardRow) => void;
  onSimulateOrder?: () => void;
  isSimulating?: boolean;
  actionLoadingId?: string | null;
}
export const RecentOrdersTable: ParentComponent<RecentOrdersTableProps> = __props => {
  const __propsWithDefaults = mergeProps({
    isSimulating: false
  } as const, __props);
  const [sortAsc, setSortAsc] = createSignal(false);
  const sortedRows = [...__propsWithDefaults.rows].sort((a, b) => {
    return sortAsc() ? a.orderNumber.localeCompare(b.orderNumber) : b.orderNumber.localeCompare(a.orderNumber);
  });
  return <div class="bg-white border border-[#E5E7EB] rounded-3xl p-5 md:p-6 shadow-xs h-full flex flex-col justify-between">
      <div>
        <div class="flex items-center justify-between mb-4">
          <div class="flex items-center gap-2">
            <h3 class="text-sm font-bold text-[#111827]">Recent Orders</h3>
            <span class="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-[#4B5563] font-mono font-semibold">
              {__propsWithDefaults.rows.length} active
            </span>
          </div>

          {__propsWithDefaults.onSimulateOrder && <button type="button" onClick={__propsWithDefaults.onSimulateOrder} disabled={__propsWithDefaults.isSimulating} class="text-xs font-semibold text-[#15803D] hover:text-[#064E3B] bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200 px-2.5 py-1 rounded-xl transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50" title="Inject a real simulated store order to test live dropship dispatch">
              <Plus class="w-3 h-3" />
              <span>{__propsWithDefaults.isSimulating ? 'Adding...' : 'Test Order'}</span>
            </button>}
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-[#E5E7EB] text-xs font-bold text-[#111827]">
                <th onClick={() => setSortAsc(!sortAsc())} class="py-2.5 pr-2 font-bold cursor-pointer select-none group">
                  <span class="inline-flex items-center gap-1">
                    Order
                    <ArrowUpDown class="w-3 h-3 text-[#6B7280] group-hover:text-[#111827]" />
                  </span>
                </th>
                <th class="py-2.5 px-3 font-bold">Customer</th>
                <th class="py-2.5 px-2 font-bold w-16"></th>
                <th class="py-2.5 px-3 font-bold">Status</th>
                <th class="py-2.5 px-3 font-bold">Total</th>
                <th class="py-2.5 pl-3 pr-1 text-right font-bold"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#F3F4F6] text-sm">
              {sortedRows.length === 0 ? <tr>
                  <td colSpan={6} class="py-8 text-center text-xs text-[#6B7280]">
                    No matching orders found. Try clearing your search query.
                  </td>
                </tr> : sortedRows.map(row => <tr class="hover:bg-slate-50/70 transition-colors">
                    {/* Order */}
                    <td class="py-3.5 pr-2 font-semibold text-[#111827] text-xs font-mono">
                      {row.orderNumber}
                    </td>

                    {/* Customer Name */}
                    <td class="py-3.5 px-3 font-semibold text-[#111827] text-sm">
                      {row.customer}
                    </td>

                    {/* Avatar + Country Code */}
                    <td class="py-3.5 px-2">
                      <div class="flex items-center gap-1.5">
                        <img src={row.avatarUrl} alt={row.customer} class="w-6 h-6 rounded-full object-cover shadow-2xs border border-slate-200" />
                        <span class="text-xs text-[#6B7280] font-medium">
                          {row.countryCode}
                        </span>
                      </div>
                    </td>

                    {/* Status Badge */}
                    <td class="py-3.5 px-3">
                      <span class={`inline-block px-3.5 py-1 rounded-full text-xs font-semibold text-white shadow-2xs ${row.status === 'Shipped' ? 'bg-[#15803D]' : row.status === 'Hold' ? 'bg-[#D97706]' : row.status === 'Processing' ? 'bg-[#0284C7]' : row.status === 'Cancelled' ? 'bg-[#475569]' : row.status === 'Failed' ? 'bg-[#DC2626]' : 'bg-[#9CA3AF]'}`}>
                        {row.status}
                      </span>
                    </td>

                    {/* Total */}
                    <td class="py-3.5 px-3 font-semibold text-[#111827] text-sm font-mono">
                      {row.total}
                    </td>

                    {/* Action Button */}
                    <td class="py-3.5 pl-3 pr-1 text-right">
                      <button type="button" onClick={() => __propsWithDefaults.onActionClick(row)} disabled={__propsWithDefaults.actionLoadingId === row.id} class="inline-flex items-center px-4 py-1 rounded-full text-xs font-semibold border border-[#E5E7EB] bg-[#F9FAFB] hover:bg-[#F3F4F6] text-[#374151] shadow-2xs transition-all cursor-pointer disabled:opacity-50">
                        {__propsWithDefaults.actionLoadingId === row.id ? <RotateCcw class="w-3 h-3 text-[#4B5563] animate-spin mr-1" /> : row.action === 'Retry' ? <RotateCcw class="w-3 h-3 text-[#4B5563] mr-1" /> : null}
                        <span>
                          {__propsWithDefaults.actionLoadingId === row.id ? 'Updating...' : row.action}
                        </span>
                      </button>
                    </td>
                  </tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </div>;
};
