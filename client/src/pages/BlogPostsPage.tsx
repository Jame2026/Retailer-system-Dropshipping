import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Plus, Search } from 'lucide-react';
import { PageContainer } from '../components/layout/PageContainer.js';
import { Button } from '../components/common/Button.js';
import { ConfirmDialog } from '../components/common/ConfirmDialog.js';
import { ErrorState } from '../components/common/ErrorState.js';
import { Pagination } from '../components/common/Pagination.js';
import { BlogPostsTable } from '../components/blog/admin/BlogPostsTable.js';
import { blogErrorMessage, useAdminPosts, useDeleteBlogPost } from '../hooks/useBlogAdmin.js';
import { useNotification } from '../context/NotificationContext.js';
import type { AdminBlogListItem, BlogPostStatus } from '../types/blog.types.js';

const FILTERS: Array<{ label: string; value?: BlogPostStatus }> = [
  { label: 'All' },
  { label: 'Published', value: 'PUBLISHED' },
  { label: 'Drafts', value: 'DRAFT' },
];

/** /admin/blog (DS-54). */
export const BlogPostsPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useNotification();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<BlogPostStatus | undefined>();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [toDelete, setToDelete] = useState<AdminBlogListItem | null>(null);
  const { data, isLoading, isError, refetch, isFetching } = useAdminPosts({ page, status, search: search || undefined });
  const remove = useDeleteBlogPost();

  // Search as the admin types, without a request per keystroke.
  useEffect(() => {
    const t = window.setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await remove.mutateAsync(toDelete.id);
      showToast('success', 'Post deleted', toDelete.title);
    } catch (error) {
      showToast('error', 'Could not delete the post', blogErrorMessage(error));
    } finally {
      setToDelete(null);
    }
  };

  const filtered = Boolean(status || search);

  return (
    <PageContainer
      title="Blog"
      subtitle="Write and publish posts for the store's Journal."
      action={<Button onClick={() => navigate('/admin/blog/new')}><Plus className="mr-1.5 h-4 w-4" /> New post</Button>}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="group" aria-label="Filter by status" className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          {FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              aria-pressed={status === f.value}
              onClick={() => { setStatus(f.value); setPage(1); }}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors ${status === f.value ? 'bg-primary text-on-primary' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <label className="relative block sm:w-72">
          <span className="sr-only">Search posts by title</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by title"
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-primary focus:outline-none"
          />
        </label>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        {isLoading ? (
          <div className="h-48 animate-pulse rounded-xl bg-slate-100" aria-label="Loading posts" />
        ) : isError ? (
          <ErrorState variant="card" title="Posts didn't load" message="Please try again." onRetry={() => refetch()} isRetrying={isFetching} />
        ) : !data || data.items.length === 0 ? (
          <div className="py-14 text-center">
            <FileText className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 font-semibold text-slate-800">{filtered ? 'No posts match' : 'No posts yet'}</p>
            <p className="mt-1 text-sm text-slate-500">
              {filtered ? 'Try another filter or search.' : 'Your first post will appear on the store at /blog once you publish it.'}
            </p>
            {!filtered && <Button className="mt-5" onClick={() => navigate('/admin/blog/new')}>Write the first post</Button>}
          </div>
        ) : (
          <div className={isFetching ? 'opacity-60 transition-opacity' : ''}>
            <BlogPostsTable rows={data.items} onDelete={setToDelete} />
            {data.totalPages > 1 && (
              <Pagination className="mt-4" page={data.page} totalPages={data.totalPages} totalCount={data.total} pageSize={data.limit} onPageChange={setPage} />
            )}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this post?"
        message={`"${toDelete?.title ?? ''}" will be removed from the store and can't be restored. To hide it but keep it, unpublish it instead.`}
        confirmLabel="Delete post"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </PageContainer>
  );
};
