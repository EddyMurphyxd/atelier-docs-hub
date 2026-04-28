import { useEffect, useState } from 'react';
import { marked } from 'marked';
import type { Content, PreviewUrl } from '../../shared/types';

interface Props {
  content: Content;
  preview: PreviewUrl | undefined;
  loading: boolean;
  hideFullSize?: boolean;
  onFullSize?: () => void;
}

function useRemoteText(url: string | undefined): { text: string | null; fetching: boolean } {
  const [text, setText] = useState<string | null>(null);
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    setFetching(true);
    setText(null);
    fetch(url)
      .then((r) => r.text())
      .then((t) => { if (!cancelled) { setText(t); setFetching(false); } })
      .catch(() => { if (!cancelled) { setText(null); setFetching(false); } });
    return () => { cancelled = true; };
  }, [url]);

  return { text, fetching };
}

function FullSizeButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="View full size"
      className="absolute top-3 right-3 z-10 bg-surface/80 backdrop-blur-sm border border-line rounded-md px-2.5 py-1.5 text-xs text-ink-muted hover:text-ink hover:bg-surface transition-colors"
    >
      View full size
    </button>
  );
}

export function ContentPreview({ content, preview, loading, hideFullSize = false, onFullSize }: Props) {
  const needsBody = content.kind === 'TEXT' || content.kind === 'MARKDOWN' || content.kind === 'CODE';
  const { text, fetching: bodyFetching } = useRemoteText(needsBody && preview ? preview.url : undefined);

  if (loading || !preview) {
    return (
      <div className="bg-surface rounded-lg shadow-soft min-h-[480px] flex items-center justify-center text-ink-muted text-sm">
        Loading preview…
      </div>
    );
  }

  const url = preview.url;
  const showBtn = !hideFullSize && !!onFullSize;

  if (content.kind === 'IMAGE') {
    return (
      <div className="relative bg-surface rounded-lg shadow-soft p-6 max-h-[60vh] overflow-auto">
        {showBtn && <FullSizeButton onClick={onFullSize} />}
        <img src={url} alt={content.title} className="w-full h-auto object-contain mx-auto" />
      </div>
    );
  }

  if (content.mimeType === 'application/pdf' || content.kind === 'DOCUMENT') {
    return (
      <div className="relative bg-surface rounded-lg shadow-soft overflow-hidden">
        {showBtn && <FullSizeButton onClick={onFullSize} />}
        <iframe src={url} title={content.title} className="w-full h-[60vh] border-0" />
      </div>
    );
  }

  if (content.kind === 'MARKDOWN') {
    if (bodyFetching || text === null) {
      return (
        <div className="bg-surface rounded-lg shadow-soft min-h-[480px] flex items-center justify-center text-ink-muted text-sm">
          Rendering…
        </div>
      );
    }
    const html = marked.parse(text, { async: false }) as string;
    return (
      <div className="relative bg-surface rounded-lg shadow-soft max-h-[60vh] overflow-auto">
        {showBtn && <FullSizeButton onClick={onFullSize} />}
        <article
          className="prose prose-stone prose-headings:font-serif prose-a:text-accent-deep prose-code:bg-sand prose-code:px-1 prose-code:rounded prose-code:before:content-none prose-code:after:content-none max-w-none p-8"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
    );
  }

  if (content.kind === 'TEXT' || content.kind === 'CODE') {
    if (bodyFetching || text === null) {
      return (
        <div className="bg-surface rounded-lg shadow-soft min-h-[480px] flex items-center justify-center text-ink-muted text-sm">
          Loading…
        </div>
      );
    }
    return (
      <div className="relative bg-surface rounded-lg shadow-soft overflow-auto max-h-[60vh]">
        {showBtn && <FullSizeButton onClick={onFullSize} />}
        <pre className="p-8 text-sm font-mono text-ink whitespace-pre-wrap break-words">{text}</pre>
      </div>
    );
  }

  return (
    <div className="bg-surface rounded-lg shadow-soft p-8 text-ink-muted text-sm">
      Preview unavailable.
    </div>
  );
}
