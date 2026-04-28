import type { TokenValidator } from '../../domain/auth/services/token-validator.js';
import type { JwtClaims } from '../../domain/auth/value-objects/jwt-claims.js';

export class ValidateTokenUseCase {
  constructor(private readonly validator: TokenValidator) {}

  async execute(token: string): Promise<JwtClaims> {
    return this.validator.validate(token);
  }
}
