import React from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Pencil, Trash2 } from 'lucide-react';
import { storefrontHref } from '../../../config/env.js';
import type { AdminBlogListItem } from '../../../types/blog.types.js';

export interface BlogPostsTableProps {
  rows: AdminBlogListItem[];
  onDelete: (post: AdminBlogListItem) => void;
}

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

const StatusPill: React.FC<{ status: AdminBlogListItem['status'] }> = ({ status }) =>
  status === 'PUBLISHED' ? (
    <span className="inline-flex rounded-full border border-primary/25 bg-primary-tint px-2 py-0.5 text-[11px] font-bold text-primary-dark">Published</span>
  ) : (
    <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-600">Draft</span>
  );

/** Admin blog list (DS-54). */
export const BlogPostsTable: React.FC<BlogPostsTableProps> = ({ rows, onDelete }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-500">
          <th className="py-2.5 pr-4 font-semibold">Post</th>
          <th className="py-2.5 pr-4 font-semibold">Status</th>
          <th className="py-2.5 pr-4 font-semibold">Published</th>
          <th className="py-2.5 pr-4 font-semibold">Last edited</th>
          <th className="py-2.5 pr-4 font-semibold">Author</th>
          <th className="py-2.5 font-semibold"><span className="sr-only">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        {rows.map((post) => (
          <tr key={post.id} className="border-b border-slate-100 transition-colors hover:bg-slate-50/70">
            <td className="max-w-[28rem] py-3 pr-4">
              <Link to={`/admin/blog/${post.id}`} className="font-semibold text-slate-900 hover:text-primary-dark hover:underline">
                {post.title}
              </Link>
              <p className="truncate font-mono text-xs text-slate-500">/blog/{post.slug} · {post.readingMinutes} min</p>
            </td>
            <td className="py-3 pr-4"><StatusPill status={post.status} /></td>
            <td className="py-3 pr-4 text-slate-600">{post.status === 'PUBLISHED' ? fmt(post.publishedAt) : '—'}</td>
            <td className="py-3 pr-4 text-slate-600">{fmt(post.updatedAt)}</td>
            <td className="py-3 pr-4 text-slate-600">{post.authorName}</td>
            <td className="py-3">
              <div className="flex items-center justify-end gap-1">
                {post.status === 'PUBLISHED' && (
                  <a
                    href={storefrontHref(`/blog/${post.slug}`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`View ${post.title} on the store`}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-primary-dark"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
                <Link to={`/admin/blog/${post.id}`} aria-label={`Edit ${post.title}`} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-primary-dark">
                  <Pencil className="h-4 w-4" />
                </Link>
                <button type="button" onClick={() => onDelete(post)} aria-label={`Delete ${post.title}`} className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
