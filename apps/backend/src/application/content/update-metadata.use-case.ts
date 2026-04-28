import type { Content } from '@ai-content/db';
import type { IContentRepository } from '../../domain/content/ports/content.repository.js';
import { ContentNotFoundError, ContentForbiddenError } from '../../domain/content/errors/index.js';

export interface UpdateMetadataInput {
  contentId: string;
  requesterId: string;
  requesterRole: string;
  title?: string;
  description?: string;
  tags?: string[];
}

export class UpdateMetadataUseCase {
  constructor(private readonly repo: IContentRepository) {}

  async execute(input: UpdateMetadataInput): Promise<Content> {
    const content = await this.repo.findById(input.contentId);
    if (!content) throw new ContentNotFoundError(input.contentId);
    if (input.requesterRole !== 'ADMIN' && content.ownerId !== input.requesterId) {
      throw new ContentForbiddenError();
    }

    const patch: Parameters<IContentRepository['update']>[1] = {};
    if (input.title !== undefined) patch.title = input.title;
    if (input.description !== undefined) patch.description = input.description;
    if (input.tags !== undefined) patch.tags = input.tags;

    return this.repo.update(input.contentId, patch);
  }
}
