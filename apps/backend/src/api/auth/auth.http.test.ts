import { describe, expect, it, beforeAll } from 'vitest';
import bcrypt from 'bcryptjs';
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
import type { AuthDependencies } from '../../infrastructure/auth/composition-root.js';
import type { AuthConfig } from '../../infrastructure/auth/auth-config.js';
import type { Session } from '../../domain/auth/entities/session.js';
import type { User } from '../../domain/auth/entities/user.js';
import type { UserRepository } from '../../domain/auth/ports/user-repository.js';
import type {
  CreateSessionInput,
  SessionRepository,
} from '../../domain/auth/ports/session-repository.js';
import { Role } from '@ai-content/db';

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

let realPasswordHash: string;
beforeAll(async () => {
  realPasswordHash = await bcrypt.hash('correct-horse-battery', 4);
});

async function buildHttp() {
  const { privateKeyPem, publicKeyPem } = getTestKeypair();
  const clock = new FakeClock(new Date());
  const config: AuthConfig = {
    issuer: ISSUER,
    privateKeyPem,
    publicKeyPem,
    accessTtlSeconds: 3600,
    issueLocal: true,
    rateLimit: { maxAttempts: 3, windowSeconds: 900 },
  };
  const users = new InMemoryUserRepository([
    {
      id: 'u-real',
      email: 'real@example.com',
      passwordHash: realPasswordHash,
      displayName: 'Real',
      role: Role.REVIEWER,
      status: 'active',
    },
  ]);
  const sessions = new InMemorySessionRepository();
  const hasher = new BcryptPasswordHasher(4);
  const issuer = new JoseTokenIssuer(
    { issuer: ISSUER, privateKeyPem, ttlSeconds: 3600 },
    clock,
  );
  const validator = new JoseTokenValidator({ issuer: ISSUER, publicKeyPem });
  const authenticator = new CredentialAuthenticator(users, hasher);
  const rateLimiter = new InMemoryRateLimiter(config.rateLimit, clock);
  const deps: AuthDependencies = {
    config,
    prisma: {} as never,
    tokenIssuer: issuer,
    login: new LoginUseCase(authenticator, issuer, sessions, rateLimiter),
    validateToken: new ValidateTokenUseCase(validator),
  };
  return { app: buildApp(deps), sessions, deps };
}

describe('HTTP /api/v1/auth/login', () => {
  it('200 on valid credentials with envelope and bearer-shaped JWT', async () => {
    const { app, sessions } = await buildHttp();
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'real@example.com', password: 'correct-horse-battery' }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: { token: string; expiresAt: string; user: { id: string; role: Role } };
    };
    expect(body.data.token.split('.').length).toBe(3);
    expect(body.data.user.role).toBe(Role.REVIEWER);
    expect(sessions.created).toHaveLength(1);
  });

  it('401 RFC-7807 on wrong password — no enumeration', async () => {
    const { app } = await buildHttp();
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'real@example.com', password: 'wrong-pass-1' }),
    });
    expect(res.status).toBe(401);
    expect(res.headers.get('content-type')).toMatch(/application\/problem\+json/);
    const body = (await res.json()) as { type: string; title: string; status: number };
    expect(body.type).toBe('/errors/invalid-credentials');
    expect(body.status).toBe(401);
  });

  it('401 with the SAME body for unknown email (anti-enumeration)', async () => {
    const { app } = await buildHttp();
    const wrong = await (
      await app.request('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'real@example.com', password: 'wrong-pass-1' }),
      })
    ).json();
    const ghost = await (
      await app.request('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'ghost@example.com', password: 'wrong-pass-2' }),
      })
    ).json();
    expect((wrong as { type: string }).type).toBe((ghost as { type: string }).type);
    expect((wrong as { detail: string }).detail).toBe((ghost as { detail: string }).detail);
  });

  it('400 RFC-7807 on malformed body', async () => {
    const { app } = await buildHttp();
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'not-email', password: 'short' }),
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { type: string };
    expect(body.type).toBe('/errors/validation');
  });

  it('429 with Retry-After after exceeding rate limit', async () => {
    const { app } = await buildHttp();
    for (let i = 0; i < 3; i++) {
      await app.request('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '5.5.5.5' },
        body: JSON.stringify({ email: 'real@example.com', password: 'wrong-pass' }),
      });
    }
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '5.5.5.5' },
      body: JSON.stringify({ email: 'real@example.com', password: 'wrong-pass' }),
    });
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toMatch(/^\d+$/);
    const body = (await res.json()) as { type: string };
    expect(body.type).toBe('/errors/rate-limited');
  });

  it('protected route: 401 missing token', async () => {
    const { app } = await buildHttp();
    const res = await app.request('/api/v1/me');
    expect(res.status).toBe(401);
    const body = (await res.json()) as { type: string; detail: string };
    expect(body.type).toBe('/errors/unauthorized');
    expect(body.detail).toBe('Missing token');
  });

  it('protected route: 401 malformed Authorization header', async () => {
    const { app } = await buildHttp();
    const res = await app.request('/api/v1/me', {
      headers: { authorization: 'NotBearer xyz' },
    });
    expect(res.status).toBe(401);
    const body = (await res.json()) as { detail: string };
    expect(body.detail).toBe('Token invalid');
  });

  it('protected route: passes with a valid bearer token from /login', async () => {
    const { app } = await buildHttp();
    const loginRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'real@example.com', password: 'correct-horse-battery' }),
    });
    const { data } = (await loginRes.json()) as { data: { token: string } };
    const meRes = await app.request('/api/v1/me', {
      headers: { authorization: `Bearer ${data.token}` },
    });
    expect(meRes.status).toBe(200);
    const meBody = (await meRes.json()) as { data: { userId: string; role: Role } };
    expect(meBody.data.userId).toBe('u-real');
    expect(meBody.data.role).toBe(Role.REVIEWER);
  });

  it('protected route: 401 "Token invalid" on tampered token', async () => {
    const { app } = await buildHttp();
    const loginRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'real@example.com', password: 'correct-horse-battery' }),
    });
    const { data } = (await loginRes.json()) as { data: { token: string } };
    const tampered = data.token.slice(0, -4) + 'AAAA';
    const meRes = await app.request('/api/v1/me', {
      headers: { authorization: `Bearer ${tampered}` },
    });
    expect(meRes.status).toBe(401);
    const meBody = (await meRes.json()) as { detail: string };
    expect(meBody.detail).toBe('Token invalid');
  });

  it('GET /health returns 200 with envelope', async () => {
    const { app } = await buildHttp();
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { status: string } };
    expect(body.data.status).toBe('ok');
  });
});
