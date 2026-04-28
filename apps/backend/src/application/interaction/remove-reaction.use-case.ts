import type { ReactionService } from '../../domain/interaction/services/reaction.service.js';
import type { ReactionSummary } from '../../domain/interaction/entities/reaction.js';

export class RemoveReactionUseCase {
  constructor(private readonly reactions: ReactionService) {}

  async execute(contentId: string, userId: string): Promise<ReactionSummary> {
    return this.reactions.removeReaction(contentId, userId);
  }
}
