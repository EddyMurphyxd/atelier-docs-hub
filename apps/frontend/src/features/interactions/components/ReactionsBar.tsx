import { ApiError } from '../../../shared/api/client';
import { useReactions } from '../hooks/useReactions';
import {
  REACTION_EMOJI_DISPLAY,
  REACTION_EMOJI_LABEL,
  REACTION_EMOJI_ORDER,
  type ReactionEmoji,
} from '../types';

interface Props {
  contentId: string;
}

export function ReactionsBar({ contentId }: Props) {
  const { summary, isLoading, isError, error, toggle, isToggling } = useReactions(contentId);

  if (isError && error instanceof ApiError && error.status === 403) return null;

  const countFor = (emoji: ReactionEmoji): number =>
    summary?.counts.find((c) => c.emoji === emoji)?.count ?? 0;
  const isActive = (emoji: ReactionEmoji): boolean => summary?.userReaction === emoji;

  return (
    <div
      className="flex items-center gap-2"
      role="group"
      aria-label="Reactions"
      aria-busy={isLoading || isToggling}
    >
      {REACTION_EMOJI_ORDER.map((emoji) => {
        const active = isActive(emoji);
        const count = countFor(emoji);
        return (
          <button
            key={emoji}
            type="button"
            onClick={() => toggle(emoji)}
            disabled={isLoading}
            aria-pressed={active}
            aria-label={`${REACTION_EMOJI_LABEL[emoji]} (${count})`}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors ${
              active
                ? 'border-accent bg-accent-soft text-ink'
                : 'border-line bg-surface text-ink-muted hover:text-ink hover:border-ink-faint'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            <span aria-hidden="true" className="text-base leading-none">
              {REACTION_EMOJI_DISPLAY[emoji]}
            </span>
            {count > 0 && (
              <span className="text-xs tabular-nums" data-testid={`reaction-count-${emoji}`}>
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
