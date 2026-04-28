import type { Role } from '@ai-content/db';

export interface JwtClaims {
  sub: string;
  role: Role;
  jti: string;
  iat: number;
  exp: number;
  iss: string;
}
