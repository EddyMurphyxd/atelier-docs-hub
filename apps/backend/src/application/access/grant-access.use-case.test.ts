import { describe, it, expect, vi } from 'vitest';
import { GrantAccessUseCase } from './grant-access.use-case.js';
import type { ContentGrantRepository } from '../../domain/access/ports/content-grant.repository.js';
import { GranteeType } from '@ai-content/db';
import { ValidationError } from '../../domain/access/errors/index.js';

const now = new Date('2026-04-21T12:00:00Z');
const clock = { now: () => now };

function makeRepo(): ContentGrantRepository {
  return {
    findForContent: vi.fn().mockResolvedValue([]),
    upsert: vi.fn().mockImplementation((d) => Promise.resolve({ id: 'g1', revokedAt: null, createdAt: now, ...d })),
    revoke: vi.fn().mockResolvedValue(undefined),
  };
}

describe('GrantAccessUseCase', () => {
  it('creates a grant without expiry', async () => {
    const repo = makeRepo();
    const uc = new GrantAccessUseCase(repo, clock);
    await uc.execute({ contentId: 'c1', granteeType: GranteeType.USER, granteeId: 'u2', grantedBy: 'u1', expiresAt: null });
    expect(repo.upsert).toHaveBeenCalledWith(expect.objectContaining({ contentId: 'c1', granteeType: GranteeType.USER }));
  });

  it('creates a team grant with future expiry', async () => {
    const repo = makeRepo();
    const uc = new GrantAccessUseCase(repo, clock);
    const future = new Date(now.getTime() + 3600_000);
    await uc.execute({ contentId: 'c1', granteeType: GranteeType.TEAM, granteeId: 't1', grantedBy: 'u1', expiresAt: future });
    expect(repo.upsert).toHaveBeenCalled();
  });

  it('throws ValidationError when expiry is in the past', async () => {
    const repo = makeRepo();
    const uc = new GrantAccessUseCase(repo, clock);
    const past = new Date(now.getTime() - 1);
    await expect(
      uc.execute({ contentId: 'c1', granteeType: GranteeType.USER, granteeId: 'u2', grantedBy: 'u1', expiresAt: past }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('throws ValidationError when expiry equals now', async () => {
    const repo = makeRepo();
    const uc = new GrantAccessUseCase(repo, clock);
    await expect(
      uc.execute({ contentId: 'c1', granteeType: GranteeType.USER, granteeId: 'u2', grantedBy: 'u1', expiresAt: now }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});
