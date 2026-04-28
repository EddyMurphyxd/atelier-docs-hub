import { describe, expect, it } from 'vitest';
import { SignJWT, importPKCS8 } from 'jose';
import { JoseTokenIssuer } from './jose-token-issuer.js';
import { JoseTokenValidator } from './jose-token-validator.js';
import { TokenRejectedError } from '../../domain/auth/errors/index.js';
import { FakeClock } from '../../test-support/clock.js';
import { getTestKeypair } from '../../test-support/keypair.js';
import { Role, type User } from '@ai-content/db';

const ISSUER = 'test-issuer';

const user: User & { status: 'active' } = {
  id: 'u1',
  email: 'a@b.co',
  passwordHash: 'h',
  displayName: 'A',
  role: Role.REVIEWER,
  active: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  status: 'active',
} as unknown as User & { status: 'active' };

describe('JoseTokenIssuer + JoseTokenValidator', () => {
  it('issues and verifies a token round-trip', async () => {
    const { privateKeyPem, publicKeyPem } = getTestKeypair();
    const clock = new FakeClock(new Date());
    const issuer = new JoseTokenIssuer(
      { issuer: ISSUER, privateKeyPem, ttlSeconds: 3600 },
      clock,
    );
    const validator = new JoseTokenValidator({ issuer: ISSUER, publicKeyPem });
    const issued = await issuer.issue({
      id: user.id,
      email: user.email,
      passwordHash: user.passwordHash,
      displayName: user.displayName,
      role: user.role,
      status: 'active',
    });
    const claims = await validator.validate(issued.token);
    expect(claims.sub).toBe('u1');
    expect(claims.role).toBe(Role.REVIEWER);
    expect(claims.iss).toBe(ISSUER);
    expect(claims.jti).toBe(issued.jti);
    expect(claims.exp - claims.iat).toBe(3600);
  });

  it('rejects an expired token with reason "expired"', async () => {
    const { publicKeyPem } = getTestKeypair();
    const validator = new JoseTokenValidator({ issuer: ISSUER, publicKeyPem });
    const expiredEpoch = Math.floor(Date.now() / 1000) - 3600;
    const expired = await reissueWithExp(expiredEpoch, ISSUER);
    const err = await validator.validate(expired).catch((e) => e);
    expect(err).toBeInstanceOf(TokenRejectedError);
    expect((err as TokenRejectedError).reason).toBe('expired');
  });

  it('rejects a tampered token', async () => {
    const { privateKeyPem, publicKeyPem } = getTestKeypair();
    const clock = new FakeClock(new Date());
    const issuer = new JoseTokenIssuer(
      { issuer: ISSUER, privateKeyPem, ttlSeconds: 3600 },
      clock,
    );
    const validator = new JoseTokenValidator({ issuer: ISSUER, publicKeyPem });
    const issued = await issuer.issue({
      id: user.id,
      email: user.email,
      passwordHash: user.passwordHash,
      displayName: user.displayName,
      role: user.role,
      status: 'active',
    });
    const tampered = issued.token.slice(0, -4) + 'AAAA';
    const err = await validator.validate(tampered).catch((e) => e);
    expect(err).toBeInstanceOf(TokenRejectedError);
    expect(['tampered', 'malformed']).toContain((err as TokenRejectedError).reason);
  });

  it('rejects a token with wrong issuer', async () => {
    const { privateKeyPem, publicKeyPem } = getTestKeypair();
    const clock = new FakeClock(new Date());
    const issuer = new JoseTokenIssuer(
      { issuer: 'other-issuer', privateKeyPem, ttlSeconds: 3600 },
      clock,
    );
    const validator = new JoseTokenValidator({ issuer: ISSUER, publicKeyPem });
    const issued = await issuer.issue({
      id: user.id,
      email: user.email,
      passwordHash: user.passwordHash,
      displayName: user.displayName,
      role: user.role,
      status: 'active',
    });
    const err = await validator.validate(issued.token).catch((e) => e);
    expect(err).toBeInstanceOf(TokenRejectedError);
    expect((err as TokenRejectedError).reason).toBe('wrong_issuer');
  });

  it('rejects malformed token strings as "malformed"', async () => {
    const { publicKeyPem } = getTestKeypair();
    const validator = new JoseTokenValidator({ issuer: ISSUER, publicKeyPem });
    const err = await validator.validate('not.a.jwt').catch((e) => e);
    expect(err).toBeInstanceOf(TokenRejectedError);
    expect((err as TokenRejectedError).reason).toBe('malformed');
  });

  it('rejects empty token strings as "missing"', async () => {
    const { publicKeyPem } = getTestKeypair();
    const validator = new JoseTokenValidator({ issuer: ISSUER, publicKeyPem });
    await expect(validator.validate('')).rejects.toThrow(/missing/);
  });

  it('rejects a token whose payload is missing required claims', async () => {
    const { privateKeyPem, publicKeyPem } = getTestKeypair();
    const validator = new JoseTokenValidator({ issuer: ISSUER, publicKeyPem });
    const key = await importPKCS8(privateKeyPem, 'RS256');
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer(ISSUER)
      .setSubject('u1')
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(key);
    const err = await validator.validate(token).catch((e) => e);
    expect(err).toBeInstanceOf(TokenRejectedError);
    expect((err as TokenRejectedError).reason).toBe('malformed');
  });

  it('refuses construction with neither publicKeyPem nor jwksUri', () => {
    expect(() => new JoseTokenValidator({ issuer: ISSUER })).toThrow();
  });
});

async function reissueWithExp(exp: number, issuer: string): Promise<string> {
  const { privateKeyPem } = getTestKeypair();
  const key = await importPKCS8(privateKeyPem, 'RS256');
  return new SignJWT({ role: Role.REVIEWER })
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuer(issuer)
    .setSubject('u1')
    .setJti('j1')
    .setIssuedAt(exp - 60)
    .setExpirationTime(exp)
    .sign(key);
}
