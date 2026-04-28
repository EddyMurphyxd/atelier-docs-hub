import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getReactions, removeReaction, upsertReaction } from '../api/reactions';
import type { ReactionEmoji, ReactionSummary } from '../types';
import { REACTION_EMOJI_ORDER } from '../types';

type MutationKind = { kind: 'toggle'; emoji: ReactionEmoji };

function applyOptimistic(
  prev: ReactionSummary | undefined,
  emoji: ReactionEmoji,
): ReactionSummary {
  const base: ReactionSummary = prev
    ? { ...prev, counts: prev.counts.map((c) => ({ ...c })) }
    : {
        counts: REACTION_EMOJI_ORDER.map((e) => ({ emoji: e, count: 0, userReacted: false })),
        userReaction: null,
      };

  const currentUserReaction = base.userReaction;
  const isRemovingActive = currentUserReaction === emoji;

  for (const c of base.counts) {
    if (c.emoji === currentUserReaction && c.userReacted) {
      c.count = Math.max(0, c.count - 1);
      c.userReacted = false;
    }
  }

  if (!isRemovingActive) {
    const target = base.counts.find((c) => c.emoji === emoji);
    if (target) {
      target.count += 1;
      target.userReacted = true;
    }
    base.userReaction = emoji;
  } else {
    base.userReaction = null;
  }

  return base;
}

export function useReactions(contentId: string, enabled = true) {
  const qc = useQueryClient();
  const queryKey = ['reactions', contentId] as const;

  const query = useQuery({
    queryKey,
    queryFn: () => getReactions(contentId),
    enabled: enabled && !!contentId,
    retry: false,
  });

  const toggle = useMutation<
    ReactionSummary,
    Error,
    MutationKind,
    { previous: ReactionSummary | undefined }
  >({
    mutationFn: ({ emoji }) => {
      const active = query.data?.userReaction;
      return active === emoji ? removeReaction(contentId) : upsertReaction(contentId, emoji);
    },
    onMutate: async ({ emoji }) => {
      await qc.cancelQueries({ queryKey });
      const previous = qc.getQueryData<ReactionSummary>(queryKey);
      qc.setQueryData<ReactionSummary>(queryKey, (prev) => applyOptimistic(prev, emoji));
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous !== undefined) {
        qc.setQueryData(queryKey, ctx.previous);
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey });
    },
  });

  return {
    summary: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    toggle: (emoji: ReactionEmoji) => toggle.mutate({ kind: 'toggle', emoji }),
    isToggling: toggle.isPending,
  };
}

export const __test__ = { applyOptimistic };
