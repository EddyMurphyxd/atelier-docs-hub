import type { JwtClaims } from '../value-objects/jwt-claims.js';

export interface TokenValidator {
  validate(token: string): Promise<JwtClaims>;
}
