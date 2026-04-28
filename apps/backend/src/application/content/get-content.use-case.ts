import type { Content } from '@ai-content/db';
import type { IContentRepository, ContentPage } from '../../domain/content/ports/content.repository.js';
import type { IAccessChecker } from '../../domain/access/services/access-checker.js';
import type { Identity } from '@ai-content/auth-shared';
import { ContentNotFoundError } from '../../domain/content/errors/index.js';
import { AccessDeniedError } from '../../domain/access/errors/index.js';

export class GetContentUseCase {
  constructor(
    private readonly repo: IContentRepository,
    private readonly checker: IAccessChecker,
  ) {}

  async executeOne(contentId: string, identity: Identity, linkToken?: string): Promise<Content> {
    const content = await this.repo.findById(contentId);
    if (!content) throw new ContentNotFoundError(contentId);

    const allowed = await this.checker.canAccess(
      identity.userId,
      contentId,
      identity.role,
      linkToken,
    );
    if (!allowed) throw new AccessDeniedError();

    return content;
  }

  async executeList(ownerId: string, cursor?: string, limit?: number): Promise<ContentPage> {
    return this.repo.findByOwner(ownerId, cursor, limit);
  }
}
