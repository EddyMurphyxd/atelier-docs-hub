import type { Content } from '@ai-content/db';
import type { IContentRepository } from '../../domain/content/ports/content.repository.js';
import type { IAccessServiceClient } from '../../domain/content/ports/access-service.client.js';
import {
  ContentNotFoundError,
  ContentAlreadyPublishedError,
  ContentForbiddenError,
} from '../../domain/content/errors/index.js';

export class PublishContentUseCase {
  constructor(
    private readonly repo: IContentRepository,
    private readonly accessClient: IAccessServiceClient,
  ) {}

  async execute(contentId: string, requesterId: string, requesterRole: string): Promise<Content> {
    const content = await this.repo.findById(contentId);
    if (!content) throw new ContentNotFoundError(contentId);
    if (content.publishedAt) throw new ContentAlreadyPublishedError(contentId);
    if (requesterRole !== 'ADMIN' && content.ownerId !== requesterId) {
      throw new ContentForbiddenError();
    }

    const updated = await this.repo.update(contentId, {
      publishedAt: new Date(),
      embeddingPending: true,
    });

    await this.accessClient.grantDefaultTeamAccess(contentId, content.ownerId);

    return updated;
  }
}
