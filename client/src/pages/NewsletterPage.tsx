import React, { useEffect, useState } from 'react';
import { Download, Mail, Search, Trash2 } from 'lucide-react';
import { PageContainer } from '../components/layout/PageContainer.js';
import { Button } from '../components/common/Button.js';
import { ConfirmDialog } from '../components/common/ConfirmDialog.js';
import { ErrorState } from '../components/common/ErrorState.js';
import { Pagination } from '../components/common/Pagination.js';
import { newsletterErrorMessage, useDeleteSubscriber, useSubscribers } from '../hooks/useNewsletter.js';
import { newsletterService } from '../services/newsletterService.js';
import { useNotification } from '../context/NotificationContext.js';
import type { NewsletterSubscriber } from '../types/newsletter.types.js';

const fmt = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** /admin/newsletter (DS-56): who signed up in the store footer. */
export const NewsletterPage: React.FC = () => {
  const { showToast } = useNotification();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [toDelete, setToDelete] = useState<NewsletterSubscriber | null>(null);
  const [exporting, setExporting] = useState(false);
  const { data, isLoading, isError, refetch, isFetching } = useSubscribers({ page, search: search || undefined });
  const remove = useDeleteSubscriber();

  useEffect(() => {
    const t = window.setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const exportCsv = async () => {
    setExporting(true);
    try {
      await newsletterService.adminExport();
    } catch (error) {
      showToast('error', 'Export failed', newsletterErrorMessage(error));
    } finally {
      setExporting(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await remove.mutateAsync(toDelete.id);
      showToast('success', 'Subscriber removed', toDelete.email);
    } catch (error) {
      showToast('error', 'Could not remove the subscriber', newsletterErrorMessage(error));
    } finally {
      setToDelete(null);
    }
  };

  const total = data?.total ?? 0;

  return (
    <PageContainer
      title="Newsletter"
      subtitle="People who subscribed in the store footer. Sending emails is not built yet."
      action={
        <Button variant="secondary" onClick={exportCsv} disabled={exporting || total === 0}>
          <Download className="mr-1.5 h-4 w-4" /> {exporting ? 'Exporting…' : 'Export CSV'}
        </Button>
      }
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-600">
          <span className="font-semibold text-slate-900">{total}</span> {search ? 'matching' : 'total'} subscriber{total === 1 ? '' : 's'}
        </p>
        <label className="relative block sm:w-72">
          <span className="sr-only">Search subscribers by email</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by email"
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-primary focus:outline-none"
          />
        </label>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        {isLoading ? (
          <div className="h-48 animate-pulse rounded-xl bg-slate-100" aria-label="Loading subscribers" />
        ) : isError ? (
          <ErrorState variant="card" title="Subscribers didn't load" message="Please try again." onRetry={() => refetch()} isRetrying={isFetching} />
        ) : !data || data.items.length === 0 ? (
          <div className="py-14 text-center">
            <Mail className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 font-semibold text-slate-800">{search ? 'No subscribers match' : 'No subscribers yet'}</p>
            <p className="mt-1 text-sm text-slate-500">
              {search ? 'Try another search.' : 'Sign-ups from the newsletter box in the store footer will appear here.'}
            </p>
          </div>
        ) : (
          <div className={isFetching ? 'opacity-60 transition-opacity' : ''}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-500">
                    <th className="py-2.5 pr-4 font-semibold">Email</th>
                    <th className="py-2.5 pr-4 font-semibold">Subscribed</th>
                    <th className="py-2.5 pr-4 font-semibold">Consent given</th>
                    <th className="py-2.5 font-semibold"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((row) => (
                    <tr key={row.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-3 pr-4 font-medium text-slate-900">{row.email}</td>
                      <td className="whitespace-nowrap py-3 pr-4 text-slate-600">{fmt(row.createdAt)}</td>
                      <td className="whitespace-nowrap py-3 pr-4 text-slate-600">{fmt(row.consentedAt)}</td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setToDelete(row)}
                          aria-label={`Remove ${row.email}`}
                          className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.totalPages > 1 && (
              <Pagination className="mt-4" page={data.page} totalPages={data.totalPages} totalCount={data.total} pageSize={data.limit} onPageChange={setPage} />
            )}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Remove this subscriber?"
        message={`${toDelete?.email ?? ''} will be deleted from the list for good. Use this when someone asks to unsubscribe or to have their data erased.`}
        confirmLabel="Remove"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </PageContainer>
  );
};
