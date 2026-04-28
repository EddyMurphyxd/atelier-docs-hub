import type { ReactionService } from '../../domain/interaction/services/reaction.service.js';
import type { ReactionSummary } from '../../domain/interaction/entities/reaction.js';

export class GetReactionSummaryUseCase {
  constructor(private readonly reactions: ReactionService) {}

  async execute(contentId: string, viewerId: string): Promise<ReactionSummary> {
    return this.reactions.getSummary(contentId, viewerId);
  }
}
