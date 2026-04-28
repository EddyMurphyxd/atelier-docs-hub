import { api } from '../../../shared/api/client';
import type { Envelope } from '../../../shared/types';
import type { ReactionEmoji, ReactionSummary } from '../types';

export async function getReactions(contentId: string): Promise<ReactionSummary> {
  const res = await api.get<Envelope<ReactionSummary>>(`/api/v1/content/${contentId}/reactions`);
  return res.data;
}

export async function upsertReaction(
  contentId: string,
  emoji: ReactionEmoji,
): Promise<ReactionSummary> {
  const res = await api.post<Envelope<ReactionSummary>>(
    `/api/v1/content/${contentId}/reactions`,
    { emoji },
  );
  return res.data;
}

export async function removeReaction(contentId: string): Promise<ReactionSummary> {
  const res = await api.delete<Envelope<ReactionSummary>>(
    `/api/v1/content/${contentId}/reactions`,
  );
  return res.data;
}
