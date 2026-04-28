import type { GranteeType } from '@ai-content/db';

export interface ContentGrant {
  id: string;
  contentId: string;
  granteeType: GranteeType;
  granteeId: string;
  grantedBy: string;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}
