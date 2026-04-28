import { describe, expect, it } from 'vitest';
import { loadAuthConfig } from './auth-config.js';
import { ConfigError } from '../../domain/auth/errors/index.js';

const baseEnv = {
  JWT_ISSUER: 'iss',
  JWT_PRIVATE_KEY: 'priv-pem',
  JWT_PUBLIC_KEY: 'pub-pem',
} as const;

describe('loadAuthConfig', () => {
  it('returns defaults when only required vars are set', () => {
    const cfg = loadAuthConfig({ ...baseEnv });
    expect(cfg.issuer).toBe('iss');
    expect(cfg.accessTtlSeconds).toBe(3600);
    expect(cfg.issueLocal).toBe(true);
    expect(cfg.rateLimit).toEqual({ maxAttempts: 5, windowSeconds: 900 });
  });

  it('honors JWT_ACCESS_TTL_SECONDS', () => {
    const cfg = loadAuthConfig({ ...baseEnv, JWT_ACCESS_TTL_SECONDS: '60' });
    expect(cfg.accessTtlSeconds).toBe(60);
  });

  it('honors JWT_ISSUE_LOCAL=false', () => {
    const cfg = loadAuthConfig({
      ...baseEnv,
      JWT_PRIVATE_KEY: undefined,
      JWT_ISSUE_LOCAL: 'false',
    });
    expect(cfg.issueLocal).toBe(false);
    expect(cfg.privateKeyPem).toBeUndefined();
  });

  it('accepts JWT_JWKS_URI in place of JWT_PUBLIC_KEY', () => {
    const cfg = loadAuthConfig({
      ...baseEnv,
      JWT_PUBLIC_KEY: undefined,
      JWT_JWKS_URI: 'https://idp.example.com/.well-known/jwks.json',
    });
    expect(cfg.jwksUri).toBe('https://idp.example.com/.well-known/jwks.json');
    expect(cfg.publicKeyPem).toBeUndefined();
  });

  it('throws ConfigError when JWT_ISSUER is missing', () => {
    expect(() => loadAuthConfig({ ...baseEnv, JWT_ISSUER: undefined })).toThrow(ConfigError);
  });

  it('throws ConfigError when neither public key nor jwks uri is set', () => {
    expect(() =>
      loadAuthConfig({ ...baseEnv, JWT_PUBLIC_KEY: undefined, JWT_JWKS_URI: undefined }),
    ).toThrow(/JWT_PUBLIC_KEY or JWT_JWKS_URI/);
  });

  it('throws ConfigError when issueLocal=true but no private key', () => {
    expect(() =>
      loadAuthConfig({ ...baseEnv, JWT_PRIVATE_KEY: undefined }),
    ).toThrow(/JWT_PRIVATE_KEY is required/);
  });

  it('throws ConfigError on invalid TTL', () => {
    expect(() =>
      loadAuthConfig({ ...baseEnv, JWT_ACCESS_TTL_SECONDS: '-1' }),
    ).toThrow(ConfigError);
  });
});
