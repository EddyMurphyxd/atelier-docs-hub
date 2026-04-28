import type { ReactionService } from '../../domain/interaction/services/reaction.service.js';
import type { ReactionSummary } from '../../domain/interaction/entities/reaction.js';

export class UpsertReactionUseCase {
  constructor(private readonly reactions: ReactionService) {}

  async execute(contentId: string, userId: string, emoji: string): Promise<ReactionSummary> {
    return this.reactions.upsertReaction(contentId, userId, emoji);
  }
}
