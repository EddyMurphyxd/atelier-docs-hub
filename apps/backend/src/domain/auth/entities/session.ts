export interface Session {
  id: string;
  userId: string;
  jti: string;
  issuedAt: Date;
  expiresAt: Date;
  userAgent: string | null;
  ip: string | null;
}
