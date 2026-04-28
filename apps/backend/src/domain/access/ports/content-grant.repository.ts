import type { GranteeType } from '@ai-content/db';
import type { ContentGrant } from '../entities/content-grant.js';

export interface UpsertGrantData {
  contentId: string;
  granteeType: GranteeType;
  granteeId: string;
  grantedBy: string;
  expiresAt: Date | null;
}

export interface ContentGrantRepository {
  findForContent(contentId: string): Promise<ContentGrant[]>;
  upsert(data: UpsertGrantData): Promise<ContentGrant>;
  revoke(grantId: string, revokedBy: string): Promise<void>;
}
