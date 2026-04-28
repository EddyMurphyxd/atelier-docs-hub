import type { ShareableLinkRepository } from '../../domain/access/ports/shareable-link.repository.js';

export class RevokeLinkUseCase {
  constructor(private readonly links: ShareableLinkRepository) {}
  execute(linkId: string, revokedBy: string): Promise<void> {
    return this.links.revoke(linkId, revokedBy);
  }
}
