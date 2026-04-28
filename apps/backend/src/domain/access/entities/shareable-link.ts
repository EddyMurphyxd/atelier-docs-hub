export interface ShareableLink {
  id: string;
  contentId: string;
  tokenHash: string;
  createdBy: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}
