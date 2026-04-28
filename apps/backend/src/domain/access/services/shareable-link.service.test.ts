import { describe, it, expect, vi } from 'vitest';
import { ShareableLinkService } from './shareable-link.service.js';
import type { ShareableLinkRepository } from '../ports/shareable-link.repository.js';
import type { CryptoService } from '../ports/crypto.port.js';
import type { Clock } from '../../auth/ports/clock.js';
import { ValidationError } from '../errors/index.js';

const now = new Date('2026-04-21T12:00:00Z');
const fakeClock: Clock = { now: () => now };

const fakeCrypto: CryptoService = {
  randomBytes: vi.fn().mockReturnValue(Buffer.alloc(32, 0xab)),
  sha256hex: vi.fn().mockReturnValue('deadbeef'),
};

function makeRepo(): ShareableLinkRepository {
  return {
    findByTokenHash: vi.fn(),
    findForContent: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockImplementation((data) => Promise.resolve({ id: 'lnk1', ...data, revokedAt: null, createdAt: now })),
    revoke: vi.fn().mockResolvedValue(undefined),
  };
}

describe('ShareableLinkService', () => {
  it('generates a link with 1h preset', async () => {
    const repo = makeRepo();
    const svc = new ShareableLinkService(repo, fakeCrypto, fakeClock);
    const { link, rawToken } = await svc.generate('c1', 'u1', '1h');
    expect(rawToken).toBeTruthy();
    expect(link.expiresAt.getTime()).toBe(now.getTime() + 60 * 60 * 1000);
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ tokenHash: 'deadbeef', contentId: 'c1' }));
  });

  it('stores tokenHash not raw token', async () => {
    const repo = makeRepo();
    const svc = new ShareableLinkService(repo, fakeCrypto, fakeClock);
    await svc.generate('c1', 'u1', '24h');
    const callArg = (repo.create as ReturnType<typeof vi.fn>).mock.calls[0]![0];
    expect(callArg).not.toHaveProperty('rawToken');
    expect(callArg.tokenHash).toBe('deadbeef');
  });

  it('throws ValidationError for custom preset without date', async () => {
    const repo = makeRepo();
    const svc = new ShareableLinkService(repo, fakeCrypto, fakeClock);
    await expect(svc.generate('c1', 'u1', 'custom')).rejects.toBeInstanceOf(ValidationError);
  });

  it('throws ValidationError for custom preset with past date', async () => {
    const repo = makeRepo();
    const svc = new ShareableLinkService(repo, fakeCrypto, fakeClock);
    const past = new Date('2026-01-01T00:00:00Z');
    await expect(svc.generate('c1', 'u1', 'custom', past)).rejects.toBeInstanceOf(ValidationError);
  });

  it('generates a link with custom future date', async () => {
    const repo = makeRepo();
    const svc = new ShareableLinkService(repo, fakeCrypto, fakeClock);
    const future = new Date('2026-05-01T00:00:00Z');
    const { link } = await svc.generate('c1', 'u1', 'custom', future);
    expect(link.expiresAt).toBe(future);
  });
});
