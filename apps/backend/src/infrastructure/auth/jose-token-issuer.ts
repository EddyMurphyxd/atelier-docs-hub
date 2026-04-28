import { SignJWT, importPKCS8 } from 'jose';
import type { KeyLike } from 'jose';
import { randomUUID } from 'node:crypto';
import type { TokenIssuer, IssuedToken } from '../../domain/auth/services/token-issuer.js';
import type { User } from '../../domain/auth/entities/user.js';
import type { Clock } from '../../domain/auth/ports/clock.js';

export interface JoseTokenIssuerConfig {
  issuer: string;
  privateKeyPem: string;
  ttlSeconds: number;
}

export class JoseTokenIssuer implements TokenIssuer {
  private signKey: Promise<KeyLike | Uint8Array> | null = null;

  constructor(
    private readonly config: JoseTokenIssuerConfig,
    private readonly clock: Clock,
  ) {}

  private getKey(): Promise<KeyLike | Uint8Array> {
    if (!this.signKey) {
      this.signKey = importPKCS8(this.config.privateKeyPem, 'RS256');
    }
    return this.signKey;
  }

  async issue(user: User): Promise<IssuedToken> {
    const now = this.clock.now();
    const iat = Math.floor(now.getTime() / 1000);
    const exp = iat + this.config.ttlSeconds;
    const jti = randomUUID();
    const key = await this.getKey();
    const token = await new SignJWT({ role: user.role })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer(this.config.issuer)
      .setSubject(user.id)
      .setJti(jti)
      .setIssuedAt(iat)
      .setExpirationTime(exp)
      .sign(key);
    return {
      token,
      jti,
      issuedAt: new Date(iat * 1000),
      expiresAt: new Date(exp * 1000),
    };
  }
}
