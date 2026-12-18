import React, { useId, useState } from 'react';
import { MarkdownContent } from '../MarkdownContent.js';

export interface BlogDraft {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverAlt: string;
}

export interface BlogEditorFieldsProps {
  draft: BlogDraft;
  onChange: (patch: Partial<BlogDraft>) => void;
  /** Shown under the URL field, e.g. "/blog/my-post" or the hint for a new post. */
  slugHint: string;
}

const FIELD = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20';

const Counter: React.FC<{ value: string; max: number }> = ({ value, max }) => (
  <span className={`text-xs tabular-nums ${value.length > max ? 'text-rose-600' : 'text-slate-400'}`}>{value.length}/{max}</span>
);

const SYNTAX_HELP = '## Heading · **bold** · *italic* · [link](https://…) · - list · 1. list · > quote · ![alt](https://image)';

export const BlogEditorFields: React.FC<BlogEditorFieldsProps> = ({ draft, onChange, slugHint }) => {
  const ids = { title: useId(), slug: useId(), excerpt: useId(), content: useId() };
  const [tab, setTab] = useState<'write' | 'preview'>('write');

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-baseline justify-between">
          <label htmlFor={ids.title} className="text-sm font-semibold text-slate-700">Title</label>
          <Counter value={draft.title} max={160} />
        </div>
        <input id={ids.title} value={draft.title} onChange={(e) => onChange({ title: e.target.value })} className={`${FIELD} text-lg font-semibold`} placeholder="What is this post about?" />
      </div>

      <div>
        <label htmlFor={ids.slug} className="text-sm font-semibold text-slate-700">URL</label>
        <div className="mt-1 flex items-center rounded-lg border border-slate-300 bg-slate-50 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
          <span className="pl-3 text-sm text-slate-500">/blog/</span>
          <input
            id={ids.slug}
            value={draft.slug}
            onChange={(e) => onChange({ slug: e.target.value.toLowerCase().replace(/\s+/g, '-') })}
            className="w-full rounded-r-lg bg-white px-2 py-2 font-mono text-sm text-slate-900 focus:outline-none"
            placeholder="made-from-the-title"
          />
        </div>
        <p className="mt-1 text-xs text-slate-500">{slugHint}</p>
      </div>

      <div>
        <div className="flex items-baseline justify-between">
          <label htmlFor={ids.excerpt} className="text-sm font-semibold text-slate-700">Summary</label>
          <Counter value={draft.excerpt} max={320} />
        </div>
        <textarea id={ids.excerpt} rows={2} value={draft.excerpt} onChange={(e) => onChange({ excerpt: e.target.value })} className={FIELD} placeholder="One or two sentences shown on the blog list and in search results." />
      </div>

      <div>
        <div className="flex items-end justify-between border-b border-slate-200">
          <label htmlFor={ids.content} className="pb-2 text-sm font-semibold text-slate-700">Post</label>
          <div role="tablist" aria-label="Editor view" className="flex">
            {(['write', 'preview'] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`-mb-px border-b-2 px-4 pb-2 text-sm font-semibold capitalize ${tab === t ? 'border-primary text-primary-dark' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        {tab === 'write' ? (
          <>
            <textarea
              id={ids.content}
              value={draft.content}
              onChange={(e) => onChange({ content: e.target.value })}
              className={`${FIELD} min-h-[440px] font-mono leading-relaxed`}
              placeholder={'Start writing…\n\n## A section heading\n\nA paragraph with **bold** words and a [link](/shop).'}
            />
            <p className="mt-1 text-xs text-slate-500">{SYNTAX_HELP}</p>
          </>
        ) : (
          <div className="theme-store mt-3 min-h-[440px] rounded-lg border border-slate-200 bg-surface p-6">
            {draft.content.trim() ? <MarkdownContent source={draft.content} /> : <p className="text-sm text-slate-500">Nothing to preview yet.</p>}
          </div>
        )}
      </div>
    </div>
  );
};
