import { PageContainer } from "../components/layout/PageContainer";
import { sourcingService } from "../services/sourcingService";
import { useNotification } from "../context/NotificationContext";
import { Button } from "../components/common/Button";
import { Clock, RefreshCw } from "lucide-solid";
import { SourcingHowItWorks } from "../components/modules/sourcing/SourcingHowItWorks";
import { SourcingSummaryStats } from "../components/modules/sourcing/SourcingSummaryStats";
import { SourcingFormCard } from "../components/modules/sourcing/SourcingFormCard";
import { SourcingHistoryList } from "../components/modules/sourcing/SourcingHistoryList";
import { SourcingFilterTabs, SourcingFilterType } from "../components/modules/sourcing/SourcingFilterTabs";
import { SourcingRequestDTO } from "../types/catalog.types";
import { createSignal, createEffect, createMemo, ParentComponent } from "solid-js";
export const SourcingPage: ParentComponent = () => {
  const {
    showToast
  } = useNotification();
  const [loading, setLoading] = createSignal(false);
  const [requests, setRequests] = createSignal<any[]>([]);
  const [loadingRequests, setLoadingRequests] = createSignal(false);
  const [filter, setFilter] = createSignal<SourcingFilterType>('all');
  const fetchRequests = async () => {
    try {
      setLoadingRequests(true);
      const data = await sourcingService.listSourcingRequests();
      setRequests(data);
    } catch {
      // Keep empty if fails
    } finally {
      setLoadingRequests(false);
    }
  };
  createEffect(() => {
    fetchRequests();
  });
  const handleSubmit = async (dto: SourcingRequestDTO) => {
    try {
      setLoading(true);
      await sourcingService.submitSourcingRequest(dto);
      showToast('success', 'Sourcing Query Submitted', 'CJ sourcing agents will contact factories and quote wholesale pricing within 24–48h.');
      await fetchRequests();
    } catch (err: any) {
      showToast('error', 'Submission Failed', err.message || 'Unable to submit sourcing request.');
      throw err;
    } finally {
      setLoading(false);
    }
  };
  const filteredRequests = createMemo(() => {
    return requests().filter(r => {
      const s = (r.status || 'PENDING').toUpperCase();
      if (filter() === 'pending') return s === 'PENDING';
      if (filter() === 'sourcing') return s === 'SOURCING';
      if (filter() === 'sourced') return s === 'SOURCED' || s === 'SUCCESS';
      return true;
    });
  }, [requests(), filter()]);
  const filterCounts = createMemo(() => ({
    all: requests().length,
    pending: requests().filter(r => !r.status || r.status === 'PENDING').length,
    sourcing: requests().filter(r => r.status === 'SOURCING').length,
    sourced: requests().filter(r => r.status === 'SOURCED' || r.status === 'SUCCESS').length
  }), [requests()]);
  return <PageContainer title="Custom Product Sourcing" subtitle="Request CJ Dropshipping agents to source any product from AliExpress, 1688, Amazon, or TikTok at factory wholesale prices">
      <SourcingHowItWorks />

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div>
          <SourcingFormCard onSubmit={handleSubmit} loading={loading()} />
        </div>

        <div class="lg:col-span-2 space-y-4">
          <SourcingSummaryStats requests={requests()} />

          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200">
            <div class="flex items-center gap-2">
              <Clock class="w-4 h-4 text-teal-600" />
              <h2 class="text-sm font-bold text-slate-900">
                Sourcing History {requests().length > 0 && `(${requests().length})`}
              </h2>
            </div>

            <div class="flex items-center gap-2">
              <SourcingFilterTabs currentFilter={filter()} onFilterChange={setFilter} counts={filterCounts()} />
              <Button variant="ghost" size="sm" onClick={fetchRequests} disabled={loadingRequests()} className="text-xs shrink-0">
                <RefreshCw class={`w-3.5 h-3.5 ${loadingRequests() ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </div>

          <SourcingHistoryList requests={filteredRequests()} loading={loadingRequests()} />
        </div>
      </div>
    </PageContainer>;
};
