import { Link } from 'react-router-dom';
import type { Content } from '../../shared/types';

const KIND_GLYPH: Record<Content['kind'], string> = {
  IMAGE: '◳',
  DOCUMENT: '❒',
  CODE: '〈/〉',
  TEXT: '¶',
  MARKDOWN: 'Md',
};

const KIND_BG: Record<Content['kind'], string> = {
  IMAGE: 'bg-sky-100 text-sky-500',
  DOCUMENT: 'bg-amber-100 text-amber-500',
  CODE: 'bg-violet-100 text-violet-500',
  TEXT: 'bg-emerald-100 text-emerald-600',
  MARKDOWN: 'bg-rose-100 text-rose-500',
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function ContentCard({ content, commentCount }: { content: Content; commentCount?: number }) {
  const MAX_TAGS = 3;
  const visibleTags = content.tags.slice(0, MAX_TAGS);
  const extraTags = content.tags.length - MAX_TAGS;

  return (
    <Link
      to={`/content/${content.id}`}
      className="block group bg-surface rounded-xl overflow-hidden shadow-card hover:shadow-card-hover transition-all duration-200 hover:-translate-y-0.5 border border-line/50"
    >
      <div className={`aspect-video flex items-center justify-center text-5xl ${KIND_BG[content.kind]} relative overflow-hidden`}>
        <span className="relative z-10 opacity-80 group-hover:scale-110 transition-transform duration-300">
          {KIND_GLYPH[content.kind]}
        </span>
        {content.publishedAt && (
          <span className="absolute top-2 right-2 text-[10px] font-semibold uppercase tracking-wider bg-white/80 text-sage px-2 py-0.5 rounded-full backdrop-blur-sm">
            Published
          </span>
        )}
      </div>
      <div className="p-4 space-y-2">
        <h3 className="font-serif text-base text-ink leading-snug line-clamp-2 group-hover:text-accent-deep transition-colors">
          {content.title}
        </h3>
        {content.description && (
          <p className="text-xs text-ink-faint line-clamp-1">{content.description}</p>
        )}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2 text-xs text-ink-faint">
            <span className="capitalize font-medium">{content.kind.toLowerCase()}</span>
            <span>·</span>
            <span>{formatDate(content.createdAt)}</span>
          </div>
          {commentCount !== undefined && commentCount > 0 && (
            <span className="text-xs text-ink-faint flex items-center gap-0.5">
              <span>💬</span>
              <span>{commentCount}</span>
            </span>
          )}
        </div>
        {visibleTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {visibleTags.map((t) => (
              <span key={t} className="chip">{t}</span>
            ))}
            {extraTags > 0 && (
              <span className="chip text-ink-faint">+{extraTags}</span>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}
