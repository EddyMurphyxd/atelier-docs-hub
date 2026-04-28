import type { Session } from '../entities/session.js';

export interface CreateSessionInput {
  userId: string;
  jti: string;
  issuedAt: Date;
  expiresAt: Date;
  userAgent: string | null;
  ip: string | null;
}

export interface SessionRepository {
  create(input: CreateSessionInput): Promise<Session>;
  findByJti(jti: string): Promise<Session | null>;
}
