export interface ApiKey {
  id: string;
  userId: string;
  label: string;
  hash: string;
  prefix: string;
  createdAt: Date;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
}
