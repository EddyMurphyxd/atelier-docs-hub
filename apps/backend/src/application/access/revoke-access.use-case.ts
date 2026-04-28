import type { ContentGrantRepository } from '../../domain/access/ports/content-grant.repository.js';

export class RevokeAccessUseCase {
  constructor(private readonly grants: ContentGrantRepository) {}
  execute(grantId: string, revokedBy: string): Promise<void> {
    return this.grants.revoke(grantId, revokedBy);
  }
}
