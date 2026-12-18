import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { resolveCoverUrl } from '../../services/blogService.js';
import { formatPostDate } from '../../hooks/useBlog.js';
import type { BlogListItem } from '../../types/blog.types.js';

export interface BlogCardProps {
  post: BlogListItem;
  /** The newest post on the first page gets a wide, side-by-side layout. */
  featured?: boolean;
}

const CoverFallback: React.FC = () => (
  <div aria-hidden="true" className="h-full w-full bg-deep bg-[radial-gradient(70%_90%_at_80%_10%,rgb(var(--color-primary)/0.5),transparent_70%)]" />
);

export const BlogCard: React.FC<BlogCardProps> = ({ post, featured = false }) => {
  const cover = resolveCoverUrl(post.coverUrl);
  return (
    <article
      className={`group relative flex overflow-hidden rounded-[var(--radius-panel)] bg-white shadow-card transition-shadow hover:shadow-card-hover ${
        featured ? 'flex-col lg:flex-row' : 'flex-col'
      }`}
    >
      <div className={`overflow-hidden bg-surface ${featured ? 'aspect-[16/10] lg:w-3/5' : 'aspect-[16/10]'}`}>
        {cover ? (
          <img
            src={cover}
            alt={post.coverAlt}
            loading={featured ? 'eager' : 'lazy'}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <CoverFallback />
        )}
      </div>

      <div className={`flex flex-1 flex-col gap-3 p-6 ${featured ? 'lg:justify-center lg:p-10' : ''}`}>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-dark">
          <time dateTime={post.publishedAt ?? undefined}>{formatPostDate(post.publishedAt)}</time>
          <span aria-hidden="true"> · </span>
          {post.readingMinutes} min read
        </p>
        <h2 className={`font-display leading-tight text-ink ${featured ? 'text-3xl sm:text-4xl' : 'text-2xl'}`}>
          {/* The whole card is clickable through this link's stretched area. */}
          <Link to={`/blog/${post.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {post.title}
          </Link>
        </h2>
        <p className={`text-body ${featured ? 'text-base sm:text-lg' : 'line-clamp-3 text-[15px]'}`}>{post.excerpt}</p>
        <span className="mt-auto inline-flex items-center gap-1 pt-2 text-sm font-semibold text-primary-dark">
          Read the story <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </span>
      </div>
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[var(--radius-panel)] ring-primary group-focus-within:ring-2" />
    </article>
  );
};
