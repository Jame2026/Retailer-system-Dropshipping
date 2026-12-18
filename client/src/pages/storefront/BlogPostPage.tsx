import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { MarkdownContent } from '../../components/blog/MarkdownContent.js';
import { ErrorState } from '../../components/common/ErrorState.js';
import { formatPostDate, isNotFound, usePublishedPost } from '../../hooks/useBlog.js';
import { resolveCoverUrl } from '../../services/blogService.js';
import { STORE_POLICY } from '../../config/storePolicy.js';

const BackLink: React.FC = () => (
  <Link to="/blog" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-dark hover:text-ink">
    <ArrowLeft className="h-4 w-4" /> All stories
  </Link>
);

const ArticleSkeleton: React.FC = () => (
  <div aria-hidden="true" className="animate-pulse space-y-5">
    <div className="h-3 w-40 rounded bg-line/70" />
    <div className="h-12 w-4/5 rounded bg-line/70" />
    <div className="h-5 w-full rounded bg-line/50" />
    <div className="aspect-[16/9] w-full rounded-[var(--radius-panel)] bg-line/60" />
  </div>
);

export const BlogPostPage: React.FC = () => {
  const { slug = '' } = useParams();
  const { data: post, isLoading, isError, error, refetch, isFetching } = usePublishedPost(slug);
  const cover = resolveCoverUrl(post?.coverUrl ?? null);

  useEffect(() => {
    document.title = post ? `${post.title} · ${STORE_POLICY.storeName}` : `Journal · ${STORE_POLICY.storeName}`;
  }, [post]);

  if (isError && isNotFound(error)) {
    return (
      <main className="flex-1 bg-surface px-4 py-24 text-center">
        <h1 className="font-display text-4xl text-ink">This story isn't here</h1>
        <p className="mx-auto mt-3 max-w-md text-body">It may have been moved or taken down.</p>
        <div className="mt-6"><BackLink /></div>
      </main>
    );
  }

  return (
    <main className="flex-1 bg-surface">
      <div className="mx-auto w-full max-w-[880px] px-4 pb-20 pt-10 sm:px-6">
        <BackLink />

        {isLoading ? (
          <div className="mt-8"><ArticleSkeleton /></div>
        ) : isError || !post ? (
          <div className="mt-8">
            <ErrorState variant="card" title="This story didn't load" message="Please try again in a moment." onRetry={() => refetch()} isRetrying={isFetching} />
          </div>
        ) : (
          <article className="mt-8">
            <header>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-dark">
                <time dateTime={post.publishedAt ?? undefined}>{formatPostDate(post.publishedAt)}</time>
                <span aria-hidden="true"> · </span>
                {post.readingMinutes} min read
              </p>
              <h1 className="mt-3 font-display text-4xl leading-[1.08] text-ink sm:text-5xl">{post.title}</h1>
              <p className="mt-4 text-xl leading-relaxed text-body">{post.excerpt}</p>
              <p className="mt-5 text-sm text-body">By <span className="font-semibold text-ink">{post.authorName}</span></p>
            </header>

            {cover && (
              <img
                src={cover}
                alt={post.coverAlt}
                className="mt-8 aspect-[16/9] w-full rounded-[var(--radius-panel)] object-cover shadow-card"
              />
            )}

            <MarkdownContent source={post.content} className="mt-10" />

            <footer className="mt-14 flex flex-col items-start justify-between gap-4 rounded-[var(--radius-panel)] bg-deep p-7 text-white sm:flex-row sm:items-center">
              <div>
                <p className="font-display text-2xl">See what's trending today</p>
                <p className="mt-1 text-sm text-white/70">Ranked every day from European searches and supplier demand.</p>
              </div>
              <Link to="/" className="inline-flex shrink-0 items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-on-primary hover:bg-primary-hover">
                Today's picks <ArrowRight className="h-4 w-4" />
              </Link>
            </footer>
          </article>
        )}
      </div>
    </main>
  );
};
