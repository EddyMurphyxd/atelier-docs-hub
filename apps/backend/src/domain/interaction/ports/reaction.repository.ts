import type { Reaction, ReactionSummary } from '../entities/reaction.js';
import type { ReactionEmoji } from '../value-objects/reaction-emoji.js';

export interface IReactionRepository {
  upsert(data: { contentId: string; userId: string; emoji: ReactionEmoji }): Promise<Reaction>;
  delete(contentId: string, userId: string): Promise<void>;
  getSummary(contentId: string, viewerId: string): Promise<ReactionSummary>;
}
