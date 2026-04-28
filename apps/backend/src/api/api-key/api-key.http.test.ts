import { describe, expect, it, beforeAll } from 'vitest';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { Role } from '@ai-content/db';
import { buildApp } from '../../app.js';
import { CredentialAuthenticator } from '../../domain/auth/services/credential-authenticator.js';
import { InMemoryRateLimiter } from '../../domain/auth/services/rate-limiter.js';
import { LoginUseCase } from '../../application/auth/login.use-case.js';
import { ValidateTokenUseCase } from '../../application/auth/validate-token.use-case.js';
import { JoseTokenIssuer } from '../../infrastructure/auth/jose-token-issuer.js';
import { JoseTokenValidator } from '../../infrastructure/auth/jose-token-validator.js';
import { BcryptPasswordHasher } from '../../infrastructure/auth/bcrypt-password-hasher.js';
import { FakeClock } from '../../test-support/clock.js';
import { getTestKeypair } from '../../test-support/keypair.js';
import { CreateApiKeyUseCase } from '../../application/api-key/create-api-key.use-case.js';
import { ListApiKeysUseCase } from '../../application/api-key/list-api-keys.use-case.js';
import { RevokeApiKeyUseCase } from '../../application/api-key/revoke-api-key.use-case.js';
import { ExchangeApiKeyUseCase } from '../../application/api-key/exchange-api-key.use-case.js';
import { RandomApiKeyGenerator } from '../../domain/api-key/services/api-key-generator.js';
import type { AuthDependencies } from '../../infrastructure/auth/composition-root.js';
import type { ApiKeyDeps } from '../../infrastructure/api-key/composition-root.js';
import type { AuthConfig } from '../../infrastructure/auth/auth-config.js';
import type { User } from '../../domain/auth/entities/user.js';
import type { Session } from '../../domain/auth/entities/session.js';
import type { UserRepository } from '../../domain/auth/ports/user-repository.js';
import type { CreateSessionInput, SessionRepository } from '../../domain/auth/ports/session-repository.js';
import type { ApiKey } from '../../domain/api-key/entities/api-key.js';
import type { ApiKeyRepository, CreateApiKeyInput } from '../../domain/api-key/ports/api-key-repository.js';

const ISSUER = 'http-test-issuer';

class InMemoryUserRepository implements UserRepository {
  constructor(private readonly users: User[]) {}
  async findActiveByEmail(email: string) {
    return this.users.find((u) => u.email === email && u.status === 'active') ?? null;
  }
  async findActiveById(id: string) {
    return this.users.find((u) => u.id === id && u.status === 'active') ?? null;
  }
}

class InMemorySessionRepository implements SessionRepository {
  readonly created: Session[] = [];
  async create(i: CreateSessionInput): Promise<Session> {
    const s: Session = {
      id: `s-${this.created.length + 1}`,
      userId: i.userId,
      jti: i.jti,
      issuedAt: i.issuedAt,
      expiresAt: i.expiresAt,
      userAgent: i.userAgent,
      ip: i.ip,
    };
    this.created.push(s);
    return s;
  }
  async findByJti(jti: string) {
    return this.created.find((s) => s.jti === jti) ?? null;
  }
}

class InMemoryApiKeyRepository implements ApiKeyRepository {
  readonly store = new Map<string, ApiKey>();
  async create(input: CreateApiKeyInput): Promise<ApiKey> {
    const key: ApiKey = {
      id: input.id,
      userId: input.userId,
      label: input.label,
      hash: input.hash,
      prefix: input.prefix,
      createdAt: new Date('2026-04-22T12:00:00Z'),
      lastUsedAt: null,
      revokedAt: null,
    };
    this.store.set(key.id, key);
    return key;
  }
  async findActiveByPrefix(prefix: string): Promise<ApiKey[]> {
    return [...this.store.values()].filter((k) => k.prefix === prefix && !k.revokedAt);
  }
  async findById(id: string): Promise<ApiKey | null> {
    return this.store.get(id) ?? null;
  }
  async listByUser(userId: string): Promise<ApiKey[]> {
    return [...this.store.values()].filter((k) => k.userId === userId);
  }
  async markUsed(id: string, at: Date): Promise<void> {
    const k = this.store.get(id);
    if (k) this.store.set(id, { ...k, lastUsedAt: at });
  }
  async revoke(id: string, at: Date): Promise<void> {
    const k = this.store.get(id);
    if (k) this.store.set(id, { ...k, revokedAt: at });
  }
}

let realPasswordHash: string;
beforeAll(async () => {
  realPasswordHash = await bcrypt.hash('correct-horse-battery', 4);
});

async function buildHttp() {
  const { privateKeyPem, publicKeyPem } = getTestKeypair();
  // Use system time so JWTs issued by JoseTokenIssuer validate against real-clock jose.
  const clock = new FakeClock(new Date());
  const config: AuthConfig = {
    issuer: ISSUER,
    privateKeyPem,
    publicKeyPem,
    accessTtlSeconds: 3600,
    issueLocal: true,
    rateLimit: { maxAttempts: 10, windowSeconds: 900 },
  };
  const user: User = {
    id: randomUUID(),
    email: 'creator@example.com',
    passwordHash: realPasswordHash,
    displayName: 'Creator',
    role: Role.CREATOR,
    status: 'active',
  };
  const users = new InMemoryUserRepository([user]);
  const sessions = new InMemorySessionRepository();
  const hasher = new BcryptPasswordHasher(4);
  const issuer = new JoseTokenIssuer({ issuer: ISSUER, privateKeyPem, ttlSeconds: 3600 }, clock);
  const validator = new JoseTokenValidator({ issuer: ISSUER, publicKeyPem });
  const authenticator = new CredentialAuthenticator(users, hasher);
  const rateLimiter = new InMemoryRateLimiter(config.rateLimit, clock);

  const authDeps: AuthDependencies = {
    config,
    prisma: {} as never,
    tokenIssuer: issuer,
    login: new LoginUseCase(authenticator, issuer, sessions, rateLimiter),
    validateToken: new ValidateTokenUseCase(validator),
  };

  const keys = new InMemoryApiKeyRepository();
  const generator = new RandomApiKeyGenerator();
  const apiKeyDeps: ApiKeyDeps = {
    create: new CreateApiKeyUseCase(keys, generator, 4),
    list: new ListApiKeysUseCase(keys),
    revoke: new RevokeApiKeyUseCase(keys, clock),
    exchange: new ExchangeApiKeyUseCase(keys, users, issuer, sessions, clock),
  };

  const app = buildApp(authDeps, undefined, undefined, undefined, apiKeyDeps);

  async function login() {
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: user.email, password: 'correct-horse-battery' }),
    });
    const { data } = (await res.json()) as { data: { token: string } };
    return data.token;
  }

  return { app, login, user, keys };
}

describe('HTTP /api/v1/auth/api-keys', () => {
  it('create → returns raw key once with 201', async () => {
    const { app, login } = await buildHttp();
    const token = await login();
    const res = await app.request('/api/v1/auth/api-keys', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ label: 'Claude Desktop' }),
    });
    expect(res.status).toBe(201);
    const { data } = (await res.json()) as { data: { id: string; prefix: string; key: string } };
    expect(data.key).toMatch(/^acp_/);
    expect(data.prefix).toMatch(/^acp_/);
    expect(data.prefix.length).toBe(12);
  });

  it('list never returns raw key; revoke is idempotent', async () => {
    const { app, login } = await buildHttp();
    const token = await login();

    const createRes = await app.request('/api/v1/auth/api-keys', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ label: 'k1' }),
    });
    const { data: created } = (await createRes.json()) as { data: { id: string } };

    const listRes = await app.request('/api/v1/auth/api-keys', {
      headers: { authorization: `Bearer ${token}` },
    });
    const { data: list } = (await listRes.json()) as { data: Array<Record<string, unknown>> };
    expect(list).toHaveLength(1);
    expect(list[0]).not.toHaveProperty('key');

    const del1 = await app.request(`/api/v1/auth/api-keys/${created.id}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(del1.status).toBe(204);
    const del2 = await app.request(`/api/v1/auth/api-keys/${created.id}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(del2.status).toBe(204);
  });

  it('management endpoints require a JWT', async () => {
    const { app } = await buildHttp();
    const res = await app.request('/api/v1/auth/api-keys', {
      method: 'POST',
      body: JSON.stringify({ label: 'x' }),
      headers: { 'content-type': 'application/json' },
    });
    expect(res.status).toBe(401);
  });
});

describe('HTTP POST /api/v1/auth/api-key/exchange', () => {
  it('accepts a valid key and returns a JWT (no prior JWT needed)', async () => {
    const { app, login } = await buildHttp();
    const token = await login();
    const createRes = await app.request('/api/v1/auth/api-keys', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ label: 'exchange-test' }),
    });
    const { data: created } = (await createRes.json()) as { data: { key: string } };

    const exchangeRes = await app.request('/api/v1/auth/api-key/exchange', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key: created.key }),
    });
    expect(exchangeRes.status).toBe(200);
    const { data } = (await exchangeRes.json()) as { data: { token: string; user: { role: string } } };
    expect(data.token.split('.')).toHaveLength(3); // JWT shape
    expect(data.user.role).toBe(Role.CREATOR);
  });

  it('rejects unknown key with 401', async () => {
    const { app } = await buildHttp();
    const res = await app.request('/api/v1/auth/api-key/exchange', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key: 'acp_unknownkeynotreal_aaaaaaaa' }),
    });
    expect(res.status).toBe(401);
  });

  it('rejects a revoked key with 401', async () => {
    const { app, login } = await buildHttp();
    const token = await login();
    const createRes = await app.request('/api/v1/auth/api-keys', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ label: 'to-revoke' }),
    });
    const { data: created } = (await createRes.json()) as { data: { id: string; key: string } };

    await app.request(`/api/v1/auth/api-keys/${created.id}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${token}` },
    });

    const exchangeRes = await app.request('/api/v1/auth/api-key/exchange', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key: created.key }),
    });
    expect(exchangeRes.status).toBe(401);
  });
});
