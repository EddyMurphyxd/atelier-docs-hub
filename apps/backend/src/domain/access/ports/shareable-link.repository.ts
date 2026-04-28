import type { ShareableLink } from '../entities/shareable-link.js';

export interface CreateLinkData {
  contentId: string;
  tokenHash: string;
  createdBy: string;
  expiresAt: Date;
}

export interface ShareableLinkRepository {
  findByTokenHash(hash: string): Promise<ShareableLink | null>;
  findForContent(contentId: string): Promise<ShareableLink[]>;
  create(data: CreateLinkData): Promise<ShareableLink>;
  revoke(linkId: string, revokedBy: string): Promise<void>;
}
