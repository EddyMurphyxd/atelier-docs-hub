import { jwtVerify, importSPKI, createRemoteJWKSet } from 'jose';
import type { JWTPayload, JWTVerifyGetKey, KeyLike } from 'jose';
import type { TokenValidator } from '../../domain/auth/services/token-validator.js';
import type { JwtClaims } from '../../domain/auth/value-objects/jwt-claims.js';
import { TokenRejectedError } from '../../domain/auth/errors/index.js';
import type { Role } from '@ai-content/db';

export interface JoseTokenValidatorConfig {
  issuer: string;
  publicKeyPem?: string;
  jwksUri?: string;
  clockToleranceSeconds?: number;
}

export class JoseTokenValidator implements TokenValidator {
  private resolver: Promise<KeyLike | Uint8Array | JWTVerifyGetKey> | null = null;

  constructor(private readonly config: JoseTokenValidatorConfig) {
    if (!config.publicKeyPem && !config.jwksUri) {
      throw new Error('JoseTokenValidator requires publicKeyPem or jwksUri');
    }
  }

  private getResolver(): Promise<KeyLike | Uint8Array | JWTVerifyGetKey> {
    if (!this.resolver) {
      if (this.config.jwksUri) {
        this.resolver = Promise.resolve(createRemoteJWKSet(new URL(this.config.jwksUri)));
      } else {
        this.resolver = importSPKI(this.config.publicKeyPem!, 'RS256');
      }
    }
    return this.resolver;
  }

  async validate(token: string): Promise<JwtClaims> {
    if (!token || typeof token !== 'string') {
      throw new TokenRejectedError('missing');
    }
    let payload: JWTPayload;
    try {
      const resolver = await this.getResolver();
      const result = await jwtVerify(token, resolver as Parameters<typeof jwtVerify>[1], {
        issuer: this.config.issuer,
        clockTolerance: this.config.clockToleranceSeconds ?? 5,
      });
      payload = result.payload;
    } catch (err) {
      throw mapJoseError(err);
    }
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.jti !== 'string' ||
      typeof payload.iat !== 'number' ||
      typeof payload.exp !== 'number' ||
      typeof payload.iss !== 'string' ||
      typeof (payload as { role?: unknown }).role !== 'string'
    ) {
      throw new TokenRejectedError('malformed');
    }
    return {
      sub: payload.sub,
      role: (payload as { role: Role }).role,
      jti: payload.jti,
      iat: payload.iat,
      exp: payload.exp,
      iss: payload.iss,
    };
  }
}

function mapJoseError(err: unknown): TokenRejectedError {
  const code = (err as { code?: string }).code;
  switch (code) {
    case 'ERR_JWT_EXPIRED':
      return new TokenRejectedError('expired');
    case 'ERR_JWT_CLAIM_VALIDATION_FAILED':
      return new TokenRejectedError('wrong_issuer');
    case 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED':
      return new TokenRejectedError('tampered');
    case 'ERR_JWS_INVALID':
    case 'ERR_JWT_INVALID':
      return new TokenRejectedError('malformed');
    default:
      return new TokenRejectedError('malformed');
  }
}
