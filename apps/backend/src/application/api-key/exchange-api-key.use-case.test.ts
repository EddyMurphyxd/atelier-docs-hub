import { describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import { Role } from '@ai-content/db';
import { ExchangeApiKeyUseCase } from './exchange-api-key.use-case.js';
import { InvalidApiKeyError } from '../../domain/api-key/errors/index.js';
import { FakeClock } from '../../test-support/clock.js';
import type { ApiKey } from '../../domain/api-key/entities/api-key.js';
import type { ApiKeyRepository } from '../../domain/api-key/ports/api-key-repository.js';
import type { UserRepository } from '../../domain/auth/ports/user-repository.js';
import type { SessionRepository } from '../../domain/auth/ports/session-repository.js';
import type { TokenIssuer } from '../../domain/auth/services/token-issuer.js';
import type { User } from '../../domain/auth/entities/user.js';

const RAW_KEY = 'acp_abcdefgh-body-goes-here-xyz';
const PREFIX = 'acp_abcdefgh'; // first 12 chars of RAW_KEY
const USER: User = {
  id: 'u1',
  email: 'creator@example.com',
  passwordHash: 'x',
  displayName: 'Creator',
  role: Role.CREATOR,
  status: 'active',
};

async function storedKey(overrides: Partial<ApiKey> = {}): Promise<ApiKey> {
  return {
    id: 'k1',
    userId: USER.id,
    label: 'test',
    hash: await bcrypt.hash(RAW_KEY, 4),
    prefix: PREFIX,
    createdAt: new Date('2026-04-22T00:00:00Z'),
    lastUsedAt: null,
    revokedAt: null,
    ...overrides,
  };
}

function build(opts: {
  candidates?: ApiKey[];
  user?: User | null;
}) {
  const keys: ApiKeyRepository = {
    create: vi.fn(),
    findActiveByPrefix: vi.fn().mockResolvedValue(opts.candidates ?? []),
    findById: vi.fn(),
    listByUser: vi.fn(),
    markUsed: vi.fn().mockResolvedValue(undefined),
    revoke: vi.fn(),
  };
  const users: UserRepository = {
    findActiveByEmail: vi.fn().mockResolvedValue(null),
    findActiveById: vi.fn().mockResolvedValue(opts.user === undefined ? USER : opts.user),
  };
  const sessions: SessionRepository = {
    create: vi.fn().mockResolvedValue(undefined),
    findByJti: vi.fn().mockResolvedValue(null),
  };
  const issuer: TokenIssuer = {
    issue: vi.fn().mockResolvedValue({
      token: 'jwt-issued',
      jti: 'j1',
      issuedAt: new Date('2026-04-22T12:00:00Z'),
      expiresAt: new Date('2026-04-22T13:00:00Z'),
    }),
  };
  const clock = new FakeClock(new Date('2026-04-22T12:00:00Z'));
  return { keys, users, sessions, issuer, clock,
    uc: new ExchangeApiKeyUseCase(keys, users, issuer, sessions, clock) };
}

describe('ExchangeApiKeyUseCase', () => {
  it('returns JWT for a valid unrevoked key and records session + markUsed', async () => {
    const candidate = await storedKey();
    const { uc, sessions, keys, issuer } = build({ candidates: [candidate] });

    const result = await uc.execute({ rawKey: RAW_KEY, ip: '127.0.0.1', userAgent: 'mcp-test' });

    expect(result.token).toBe('jwt-issued');
    expect(result.user).toEqual({ id: USER.id, email: USER.email, role: USER.role });
    expect(issuer.issue).toHaveBeenCalledWith(USER);
    expect(sessions.create).toHaveBeenCalledOnce();
    expect(keys.markUsed).toHaveBeenCalledWith('k1', new Date('2026-04-22T12:00:00Z'));
  });

  it('rejects unknown key (no prefix match) without leaking', async () => {
    const { uc, issuer, sessions, keys } = build({ candidates: [] });
    await expect(uc.execute({ rawKey: RAW_KEY, ip: '1.1.1.1', userAgent: null }))
      .rejects.toBeInstanceOf(InvalidApiKeyError);
    // No session, no JWT, no markUsed on failure.
    expect(issuer.issue).not.toHaveBeenCalled();
    expect(sessions.create).not.toHaveBeenCalled();
    expect(keys.markUsed).not.toHaveBeenCalled();
  });

  it('rejects revoked key', async () => {
    const candidate = await storedKey({ revokedAt: new Date('2026-04-21T00:00:00Z') });
    const { uc } = build({ candidates: [candidate] });
    await expect(uc.execute({ rawKey: RAW_KEY, ip: '1.1.1.1', userAgent: null }))
      .rejects.toBeInstanceOf(InvalidApiKeyError);
  });

  it('rejects key whose owning user is inactive/missing', async () => {
    const candidate = await storedKey();
    const { uc, issuer } = build({ candidates: [candidate], user: null });
    await expect(uc.execute({ rawKey: RAW_KEY, ip: '1.1.1.1', userAgent: null }))
      .rejects.toBeInstanceOf(InvalidApiKeyError);
    expect(issuer.issue).not.toHaveBeenCalled();
  });

  it('rejects a different raw key that shares the prefix (bcrypt mismatch)', async () => {
    const candidate = await storedKey();
    const { uc } = build({ candidates: [candidate] });
    await expect(uc.execute({ rawKey: 'acp_abcdefgh' + 'WRONG-BODY', ip: '1.1.1.1', userAgent: null }))
      .rejects.toBeInstanceOf(InvalidApiKeyError);
  });
});
