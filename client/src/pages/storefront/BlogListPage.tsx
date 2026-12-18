import React, { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { BlogCard } from '../../components/blog/BlogCard.js';
import { ErrorState } from '../../components/common/ErrorState.js';
import { usePublishedPosts } from '../../hooks/useBlog.js';
import { STORE_POLICY } from '../../config/storePolicy.js';

const PageButton: React.FC<{ to: string; disabled: boolean; children: React.ReactNode; label: string }> = ({ to, disabled, children, label }) =>
  disabled ? (
    <span aria-disabled="true" className="inline-flex items-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-body/50">
      {children}
    </span>
  ) : (
    <Link to={to} aria-label={label} className="inline-flex items-center gap-2 rounded-full border border-ink/20 px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-primary hover:bg-primary hover:text-on-primary">
      {children}
    </Link>
  );

const CardSkeleton: React.FC<{ featured?: boolean }> = ({ featured }) => (
  <div aria-hidden="true" className={`animate-pulse overflow-hidden rounded-[var(--radius-panel)] bg-white ${featured ? 'md:col-span-2 xl:col-span-3' : ''}`}>
    <div className={`bg-line/60 ${featured ? 'aspect-[21/9]' : 'aspect-[16/10]'}`} />
    <div className="space-y-3 p-6">
      <div className="h-3 w-1/3 rounded bg-line/70" />
      <div className="h-6 w-4/5 rounded bg-line/70" />
      <div className="h-4 w-full rounded bg-line/50" />
    </div>
  </div>
);

export const BlogListPage: React.FC = () => {
  const [params] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const { data, isLoading, isError, refetch, isFetching } = usePublishedPosts(page);

  useEffect(() => {
    document.title = `Journal · ${STORE_POLICY.storeName}`;
  }, []);

  const posts = data?.items ?? [];
  // The newest post leads the first page; later pages are a plain grid.
  const featured = page === 1 ? posts[0] : undefined;
  const rest = featured ? posts.slice(1) : posts;

  return (
    <main className="flex-1 bg-surface">
      <header className="mx-auto w-full max-w-[1920px] px-4 pb-10 pt-14 sm:px-6 lg:px-10 2xl:px-14">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary-dark">The Journal</p>
        <h1 className="mt-3 max-w-3xl font-display text-5xl leading-[1.05] text-ink sm:text-6xl">
          Notes on what Europe is <span className="italic text-primary-dark">buying</span> right now
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-body">
          Buying guides, trend notes and the reasoning behind what we stock.
        </p>
      </header>

      <section aria-label="Posts" className="mx-auto w-full max-w-[1920px] px-4 pb-20 sm:px-6 lg:px-10 2xl:px-14">
        {isLoading ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            <CardSkeleton featured />
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : isError ? (
          <ErrorState variant="card" title="The journal didn't load" message="Please try again in a moment." onRetry={() => refetch()} isRetrying={isFetching} />
        ) : posts.length === 0 ? (
          <div className="rounded-[var(--radius-panel)] border border-dashed border-ink/15 bg-white/60 px-6 py-16 text-center">
            <h2 className="font-display text-3xl text-ink">First stories coming soon</h2>
            <p className="mx-auto mt-3 max-w-md text-body">We're writing our first guides. In the meantime, see what's trending today.</p>
            <Link to="/" className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-on-primary hover:bg-primary-hover">
              See today's trending picks <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className={`grid gap-6 md:grid-cols-2 xl:grid-cols-3 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
            {featured && (
              <div className="md:col-span-2 xl:col-span-3">
                <BlogCard post={featured} featured />
              </div>
            )}
            {rest.map((post) => <BlogCard key={post.slug} post={post} />)}
          </div>
        )}

        {data && data.totalPages > 1 && (
          <nav aria-label="Journal pages" className="mt-12 flex items-center justify-center gap-4">
            <PageButton to={`/blog?page=${page - 1}`} disabled={page <= 1} label="Newer posts">
              <ArrowLeft className="h-4 w-4" /> Newer
            </PageButton>
            <span className="text-sm text-body">Page {page} of {data.totalPages}</span>
            <PageButton to={`/blog?page=${page + 1}`} disabled={page >= data.totalPages} label="Older posts">
              Older <ArrowRight className="h-4 w-4" />
            </PageButton>
          </nav>
        )}
      </section>
    </main>
  );
};
