import { useAnalysis } from '../hooks/useAnalysis';

interface Props {
  contentId: string;
}

export function BriefAnalysisSection({ contentId }: Props) {
  const { data, isLoading } = useAnalysis(contentId);

  if (isLoading) return null;
  if (!data) return null;

  if (data.status === 'unavailable') {
    return (
      <section className="mt-6 p-5 rounded-lg border border-line bg-surface">
        <h3 className="label mb-2">Summary</h3>
        <p className="text-ink-muted text-sm">
          No summary yet. It is generated automatically on upload.
        </p>
      </section>
    );
  }

  if (data.status === 'pending' || data.status === 'processing') {
    return (
      <section className="mt-6 p-5 rounded-lg border border-line bg-surface">
        <h3 className="label mb-1">Summary</h3>
        <p className="text-xs text-ink-muted mt-1 mb-3">Generated automatically — may contain mistakes.</p>
        <div className="flex items-center gap-2 text-ink-muted text-sm">
          <span className="inline-block w-4 h-4 border-2 border-ink-muted border-t-transparent rounded-full animate-spin" />
          Generating…
        </div>
      </section>
    );
  }

  if (data.status === 'failed') {
    return (
      <section className="mt-6 p-5 rounded-lg border border-line bg-surface">
        <h3 className="label mb-2">Summary</h3>
        <p className="text-ink-muted text-sm">Summary unavailable for this content.</p>
      </section>
    );
  }

  const { description, tags, suggestedTitle } = data.result!;

  return (
    <section className="mt-6 p-5 rounded-lg border border-line bg-surface space-y-4">
      <div>
        <h3 className="label">Summary</h3>
        <p className="text-xs text-ink-muted mt-1">Generated automatically — may contain mistakes.</p>
      </div>

      {suggestedTitle && (
        <div>
          <div className="text-xs text-ink-muted uppercase tracking-wide mb-1">Suggested title</div>
          <p className="text-sm text-ink font-medium">{suggestedTitle}</p>
        </div>
      )}

      {description && (
        <div>
          <div className="text-xs text-ink-muted uppercase tracking-wide mb-1">Description</div>
          <p className="text-sm text-ink leading-relaxed">{description}</p>
        </div>
      )}

      {tags.length > 0 && (
        <div>
          <div className="text-xs text-ink-muted uppercase tracking-wide mb-2">Tags</div>
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span key={tag} className="chip">
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
