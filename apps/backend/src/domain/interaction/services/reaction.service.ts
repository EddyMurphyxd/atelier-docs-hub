import type { IReactionRepository } from '../ports/reaction.repository.js';
import type { ReactionSummary } from '../entities/reaction.js';
import { type ReactionEmoji, isReactionEmoji } from '../value-objects/reaction-emoji.js';
import { InvalidReactionEmojiError } from '../errors/index.js';

export class ReactionService {
  constructor(private readonly reactions: IReactionRepository) {}

  async upsertReaction(contentId: string, userId: string, emoji: string): Promise<ReactionSummary> {
    if (!isReactionEmoji(emoji)) throw new InvalidReactionEmojiError(emoji);
    await this.reactions.upsert({ contentId, userId, emoji: emoji as ReactionEmoji });
    return this.reactions.getSummary(contentId, userId);
  }

  async removeReaction(contentId: string, userId: string): Promise<ReactionSummary> {
    await this.reactions.delete(contentId, userId);
    return this.reactions.getSummary(contentId, userId);
  }

  async getSummary(contentId: string, viewerId: string): Promise<ReactionSummary> {
    return this.reactions.getSummary(contentId, viewerId);
  }
}
