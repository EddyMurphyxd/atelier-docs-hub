import { describe, expect, it, vi } from 'vitest';
import { LoginUseCase } from './login.use-case.js';
import { CredentialAuthenticator } from '../../domain/auth/services/credential-authenticator.js';
import { InMemoryRateLimiter } from '../../domain/auth/services/rate-limiter.js';
import { InvalidCredentialsError, RateLimitedError } from '../../domain/auth/errors/index.js';
import { FakeClock } from '../../test-support/clock.js';
import type { TokenIssuer } from '../../domain/auth/services/token-issuer.js';
import type { SessionRepository } from '../../domain/auth/ports/session-repository.js';
import type { UserRepository } from '../../domain/auth/ports/user-repository.js';
import type { PasswordHasher } from '../../domain/auth/services/password-hasher.js';
import type { User } from '../../domain/auth/entities/user.js';
import { Role } from '@ai-content/db';

const knownUser: User = {
  id: 'u1',
  email: 'real@example.com',
  passwordHash: 'real-hash',
  displayName: 'Real',
  role: Role.REVIEWER,
  status: 'active',
};

function build(opts: {
  userFound?: User | null;
  passwordOk?: boolean;
}) {
  const clock = new FakeClock(new Date('2026-04-21T00:00:00Z'));
  const userRepo: UserRepository = {
    findActiveByEmail: vi.fn().mockResolvedValue(opts.userFound ?? null),
    findActiveById: vi.fn().mockResolvedValue(opts.userFound ?? null),
  };
  const hasher: PasswordHasher = {
    hash: vi.fn().mockResolvedValue('h'),
    verify: vi.fn().mockResolvedValue(opts.passwordOk ?? false),
  };
  const issuer: TokenIssuer = {
    issue: vi.fn().mockImplementation(async () => ({
      token: 'signed.jwt.value',
      jti: 'jti-1',
      issuedAt: clock.now(),
      expiresAt: new Date(clock.now().getTime() + 3600_000),
    })),
  };
  const sessions: SessionRepository = {
    create: vi.fn().mockImplementation(async (i) => ({
      id: 's1',
      userId: i.userId,
      jti: i.jti,
      issuedAt: i.issuedAt,
      expiresAt: i.expiresAt,
      userAgent: i.userAgent,
      ip: i.ip,
    })),
    findByJti: vi.fn(),
  };
  const rateLimiter = new InMemoryRateLimiter({ maxAttempts: 3, windowSeconds: 60 }, clock);
  const authenticator = new CredentialAuthenticator(userRepo, hasher);
  const useCase = new LoginUseCase(authenticator, issuer, sessions, rateLimiter);
  return { useCase, sessions, issuer, hasher, userRepo, rateLimiter, clock };
}

describe('LoginUseCase', () => {
  it('returns token + expiresAt + user on success', async () => {
    const ctx = build({ userFound: knownUser, passwordOk: true });
    const result = await ctx.useCase.execute({
      email: 'real@example.com',
      password: 'correct-horse',
      ip: '1.1.1.1',
      userAgent: 'vitest',
    });
    expect(result.token).toBe('signed.jwt.value');
    expect(result.user).toEqual({ id: 'u1', email: 'real@example.com', role: Role.REVIEWER });
    expect(ctx.sessions.create).toHaveBeenCalledOnce();
  });

  it('persists a Session with jti, ip, userAgent', async () => {
    const ctx = build({ userFound: knownUser, passwordOk: true });
    await ctx.useCase.execute({
      email: 'real@example.com',
      password: 'correct-horse',
      ip: '8.8.8.8',
      userAgent: 'curl/8',
    });
    expect(ctx.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u1', jti: 'jti-1', ip: '8.8.8.8', userAgent: 'curl/8' }),
    );
  });

  it('throws InvalidCredentialsError on wrong password', async () => {
    const ctx = build({ userFound: knownUser, passwordOk: false });
    await expect(
      ctx.useCase.execute({
        email: 'real@example.com',
        password: 'wrong-pass-1',
        ip: 'ip',
        userAgent: null,
      }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(ctx.sessions.create).not.toHaveBeenCalled();
  });

  it('still counts failed attempts toward rate limit', async () => {
    const ctx = build({ userFound: knownUser, passwordOk: false });
    for (let i = 0; i < 3; i++) {
      await ctx.useCase
        .execute({ email: 'real@example.com', password: 'wrong-pass', ip: '1.2.3.4', userAgent: null })
        .catch(() => {});
    }
    await expect(
      ctx.useCase.execute({
        email: 'real@example.com',
        password: 'wrong-pass',
        ip: '1.2.3.4',
        userAgent: null,
      }),
    ).rejects.toBeInstanceOf(RateLimitedError);
  });

  it('resets the rate limit bucket on successful login', async () => {
    const ctx = build({ userFound: knownUser, passwordOk: true });
    for (let i = 0; i < 3; i++) {
      await ctx.useCase.execute({
        email: 'real@example.com',
        password: 'correct-horse',
        ip: '1.2.3.4',
        userAgent: null,
      });
    }
    await expect(
      ctx.useCase.execute({
        email: 'real@example.com',
        password: 'correct-horse',
        ip: '1.2.3.4',
        userAgent: null,
      }),
    ).resolves.toBeDefined();
  });

  it('rejects malformed inputs (Email VO throws)', async () => {
    const ctx = build({ userFound: knownUser, passwordOk: true });
    await expect(
      ctx.useCase.execute({ email: 'not-email', password: 'correct-horse', ip: 'ip', userAgent: null }),
    ).rejects.toThrow(/Invalid email/);
  });

  it('rejects too-short passwords (PlaintextPassword VO throws)', async () => {
    const ctx = build({ userFound: knownUser, passwordOk: true });
    await expect(
      ctx.useCase.execute({ email: 'real@example.com', password: 'short', ip: 'ip', userAgent: null }),
    ).rejects.toThrow(/at least 8/);
  });
});
