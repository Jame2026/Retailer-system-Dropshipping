import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { PageContainer } from '../components/layout/PageContainer.js';
import { Button } from '../components/common/Button.js';
import { ErrorState } from '../components/common/ErrorState.js';
import { BlogEditorFields, type BlogDraft } from '../components/blog/admin/BlogEditorFields.js';
import { CoverPicker } from '../components/blog/admin/CoverPicker.js';
import { blogErrorMessage, useAdminPost, useSaveBlogPost } from '../hooks/useBlogAdmin.js';
import { resolveCoverUrl } from '../services/blogService.js';
import { useNotification } from '../context/NotificationContext.js';
import { storefrontHref } from '../config/env.js';
import type { BlogPostInput, BlogPostStatus } from '../types/blog.types.js';

const EMPTY: BlogDraft = { title: '', slug: '', excerpt: '', content: '', coverAlt: '' };

/** keep = leave the saved cover; new = a fresh upload; removed = clear it. */
type CoverState = { kind: 'keep' } | { kind: 'new'; dataUrl: string } | { kind: 'removed' };

/** /admin/blog/new and /admin/blog/:id (DS-54). */
export const BlogEditorPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useNotification();
  const { data: post, isLoading, isError, refetch } = useAdminPost(id);
  const save = useSaveBlogPost();
  const [draft, setDraft] = useState<BlogDraft>(EMPTY);
  const [cover, setCover] = useState<CoverState>({ kind: 'keep' });
  const [savedSlug, setSavedSlug] = useState('');

  useEffect(() => {
    if (!post) return;
    setDraft({ title: post.title, slug: post.slug, excerpt: post.excerpt, content: post.content, coverAlt: post.coverAlt });
    setSavedSlug(post.slug);
    setCover({ kind: 'keep' });
  }, [post]);

  const status: BlogPostStatus = post?.status ?? 'DRAFT';
  const coverPreview =
    cover.kind === 'new' ? cover.dataUrl : cover.kind === 'removed' ? null : resolveCoverUrl(post?.coverUrl ?? null);

  const submit = async (nextStatus: BlogPostStatus) => {
    const input: Partial<BlogPostInput> = {
      title: draft.title.trim(),
      excerpt: draft.excerpt.trim(),
      content: draft.content,
      coverAlt: draft.coverAlt.trim() || null,
      status: nextStatus,
      // Only send the URL when it was typed or changed, so a new title never moves a live post.
      ...(draft.slug.trim() && draft.slug.trim() !== savedSlug ? { slug: draft.slug.trim() } : {}),
      ...(cover.kind === 'new' ? { coverImage: cover.dataUrl } : cover.kind === 'removed' ? { coverImage: null } : {}),
    };
    try {
      const result = await save.mutateAsync({ id, input });
      const verb = nextStatus === 'PUBLISHED' ? (status === 'PUBLISHED' ? 'Post updated' : 'Post published') : status === 'PUBLISHED' ? 'Post unpublished' : 'Draft saved';
      showToast('success', verb, result.title);
      setSavedSlug(result.slug);
      setDraft((d) => ({ ...d, slug: result.slug }));
      setCover({ kind: 'keep' });
      if (!id) navigate(`/admin/blog/${result.id}`, { replace: true });
    } catch (error) {
      showToast('error', 'Could not save the post', blogErrorMessage(error));
    }
  };

  if (id && isError) {
    return (
      <PageContainer title="Edit post">
        <ErrorState variant="card" title="Post not found" message="It may have been deleted." onRetry={() => refetch()} />
      </PageContainer>
    );
  }

  const busy = save.isPending;
  const actions = (
    <>
      {status === 'PUBLISHED' && (
        <a href={storefrontHref(`/blog/${savedSlug}`)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-dark hover:underline">
          View live <ExternalLink className="h-4 w-4" />
        </a>
      )}
      {status === 'PUBLISHED' ? (
        <>
          <Button variant="outline" disabled={busy} onClick={() => submit('DRAFT')}>Unpublish</Button>
          <Button isLoading={busy} onClick={() => submit('PUBLISHED')}>Update</Button>
        </>
      ) : (
        <>
          <Button variant="outline" disabled={busy} onClick={() => submit('DRAFT')}>Save draft</Button>
          <Button isLoading={busy} onClick={() => submit('PUBLISHED')}>Publish</Button>
        </>
      )}
    </>
  );

  return (
    <PageContainer
      title={id ? 'Edit post' : 'New post'}
      subtitle={id && post ? `${status === 'PUBLISHED' ? 'Published' : 'Draft'} · last saved ${new Date(post.updatedAt).toLocaleString()}` : 'Write in Markdown; use Preview to see it as shoppers will.'}
      action={actions}
    >
      <Link to="/admin/blog" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> All posts
      </Link>
      {id && isLoading ? (
        <div className="h-96 animate-pulse rounded-2xl bg-slate-100" aria-label="Loading post" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <BlogEditorFields
              draft={draft}
              onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
              slugHint={savedSlug ? `Live address: /blog/${savedSlug}. Changing it breaks links people already shared.` : 'Leave empty to make one from the title.'}
            />
          </section>
          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:sticky lg:top-6">
            <CoverPicker
              preview={coverPreview}
              alt={draft.coverAlt}
              onPick={(dataUrl) => setCover({ kind: 'new', dataUrl })}
              onRemove={() => setCover({ kind: 'removed' })}
              onAltChange={(coverAlt) => setDraft((d) => ({ ...d, coverAlt }))}
            />
          </aside>
        </div>
      )}
    </PageContainer>
  );
};
