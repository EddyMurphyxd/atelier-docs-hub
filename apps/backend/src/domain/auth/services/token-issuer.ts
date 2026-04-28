import type { User } from '../entities/user.js';

export interface IssuedToken {
  token: string;
  jti: string;
  issuedAt: Date;
  expiresAt: Date;
}

export interface TokenIssuer {
  issue(user: User): Promise<IssuedToken>;
}
