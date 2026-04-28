import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getContent, getPreviewUrl, publishContent } from './api';
import { ContentPreview } from './ContentPreview';
import { useAuth } from '../../shared/auth/auth-context';
import { ApiError } from '../../shared/api/client';
import { SharingPanel } from '../sharing/SharingPanel';
import { ReactionsBar, CommentThread } from '../interactions';
import { BriefAnalysisSection } from '../analysis/components/BriefAnalysisSection';
import { FullSizePreviewModal } from '../../shared/components/FullSizePreviewModal';
import { copyToClipboard } from '../../shared/utils/clipboard';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function ContentDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { user, role } = useAuth();
  const qc = useQueryClient();
  const [shareOpen, setShareOpen] = useState(false);
  const [fullSizeOpen, setFullSizeOpen] = useState(false);

  const contentQ = useQuery({
    queryKey: ['content', id],
    queryFn: () => getContent(id),
    enabled: !!id,
    retry: (_count, err) => !(err instanceof ApiError && (err.status === 403 || err.status === 404)),
  });

  const previewQ = useQuery({
    queryKey: ['content', id, 'preview'],
    queryFn: () => getPreviewUrl(id),
    enabled: !!id && contentQ.isSuccess,
    retry: false,
  });

  const publishMut = useMutation({
    mutationFn: () => publishContent(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['content', id] }),
  });

  if (contentQ.isLoading) return <div className="text-ink-muted text-sm">Loading…</div>;
  if (contentQ.isError) {
    const err = contentQ.error;
    if (err instanceof ApiError && err.status === 403) {
      return (
        <div className="text-center py-20">
          <h1 className="font-serif text-3xl text-ink mb-3">Access denied</h1>
          <p className="text-ink-muted text-sm">You do not have access to this content.</p>
        </div>
      );
    }
    if (err instanceof ApiError && err.status === 404) {
      return (
        <div className="text-center py-20">
          <h1 className="font-serif text-3xl text-ink mb-3">Not found</h1>
          <p className="text-ink-muted text-sm">This content does not exist or has been removed.</p>
        </div>
      );
    }
    return <div className="text-terracotta text-sm">Could not load content.</div>;
  }

  const content = contentQ.data!;
  const isOwner = user?.id === content.ownerId;
  const canManage = isOwner || role === 'ADMIN';

  async function handleCopyLink() {
    copyToClipboard(window.location.href);
  }

  return (
    <div className="flex flex-col w-full px-6 py-8">
      {/* Row 1: preview (left) + sidebar (right) */}
      <div className="flex flex-col xl:flex-row w-full gap-8">
        {/* Left pane — preview */}
        <div className="xl:w-[65%] flex flex-col">
          <ContentPreview
            content={content}
            preview={previewQ.data}
            loading={previewQ.isLoading}
            onFullSize={() => setFullSizeOpen(true)}
          />
        </div>

        {/* Right pane — metadata */}
        <div className="xl:w-[35%] space-y-8">
          {/* Breadcrumb */}
          <Link
            to="/browse"
            className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink"
          >
            ← All content
          </Link>

          {/* Header */}
          <div>
            <div className="label mb-2">{content.kind.toLowerCase()}</div>
            <h1 className="font-serif text-3xl text-ink tracking-wide leading-tight">{content.title}</h1>
            {content.description && (
              <p className="mt-3 text-ink-muted text-sm leading-relaxed">{content.description}</p>
            )}
          </div>

          {/* Metadata card */}
          <div className="card space-y-5">
            <div>
              <div className="label mb-1">Created</div>
              <div className="text-sm text-ink">{formatDate(content.createdAt)}</div>
            </div>
            <div>
              <div className="label mb-1">Status</div>
              <div className="text-sm text-ink">
                {content.publishedAt ? `Published ${formatDate(content.publishedAt)}` : 'Draft'}
              </div>
            </div>
            <div>
              <div className="label mb-1">Visibility</div>
              <div className="text-sm text-ink capitalize">{content.visibility.toLowerCase()}</div>
            </div>
            {content.tags.length > 0 && (
              <div>
                <div className="label mb-2">Tags</div>
                <div className="flex flex-wrap gap-1.5">
                  {content.tags.map((t) => (
                    <span key={t} className="chip">{t}</span>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-4 pt-4 border-t border-line space-y-3">
              {canManage && !content.publishedAt && (
                <button
                  onClick={() => publishMut.mutate()}
                  disabled={publishMut.isPending}
                  className="btn-primary w-full"
                >
                  {publishMut.isPending ? 'Publishing…' : 'Publish'}
                </button>
              )}
              {canManage ? (
                <button onClick={() => setShareOpen(true)} className="w-full py-3 rounded-lg bg-accent text-white text-sm font-medium hover:bg-accent-deep transition-colors">
                  Share
                </button>
              ) : (
                <button onClick={handleCopyLink} className="btn-ghost border border-line rounded-md w-full py-3">
                  Copy link
                </button>
              )}
            </div>
          </div>

          {/* Summary (AI analysis) */}
          <BriefAnalysisSection contentId={content.id} />
        </div>
      </div>

      {/* Row 2: full-width reactions + comments */}
      <div className="w-full mt-8 pt-8 space-y-6 border-t border-line">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg text-ink">Reactions</h2>
          <ReactionsBar contentId={content.id} />
        </div>

        <div className="bg-surface rounded-lg shadow-soft p-6">
          <CommentThread contentId={content.id} />
        </div>
      </div>

      <SharingPanel
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        contentId={content.id}
      />

      {fullSizeOpen && (
        <FullSizePreviewModal
          open={fullSizeOpen}
          onClose={() => setFullSizeOpen(false)}
          content={content}
          preview={previewQ.data}
        />
      )}
    </div>
  );
}
