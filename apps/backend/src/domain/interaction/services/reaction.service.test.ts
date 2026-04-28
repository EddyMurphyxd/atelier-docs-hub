import { describe, it, expect, vi } from 'vitest';
import { ReactionService } from './reaction.service.js';
import type { IReactionRepository } from '../ports/reaction.repository.js';
import { InvalidReactionEmojiError } from '../errors/index.js';
import type { ReactionSummary } from '../entities/reaction.js';

const emptySummary: ReactionSummary = {
  counts: [
    { emoji: 'LOVE', count: 0, userReacted: false },
    { emoji: 'THUMBSUP', count: 0, userReacted: false },
    { emoji: 'QUESTION', count: 0, userReacted: false },
  ],
  userReaction: null,
};

function makeRepo(overrides: Partial<IReactionRepository> = {}): IReactionRepository {
  return {
    upsert: vi.fn().mockResolvedValue({ id: 'r1', contentId: 'c1', userId: 'u1', emoji: 'LOVE', createdAt: new Date(), updatedAt: new Date() }),
    delete: vi.fn().mockResolvedValue(undefined),
    getSummary: vi.fn().mockResolvedValue(emptySummary),
    ...overrides,
  };
}

describe('ReactionService', () => {
  it('upserts a valid emoji reaction and returns summary', async () => {
    const repo = makeRepo();
    const svc = new ReactionService(repo);
    const result = await svc.upsertReaction('c1', 'u1', 'LOVE');
    expect(repo.upsert).toHaveBeenCalledWith({ contentId: 'c1', userId: 'u1', emoji: 'LOVE' });
    expect(result).toEqual(emptySummary);
  });

  it('throws InvalidReactionEmojiError for unknown emoji', async () => {
    const repo = makeRepo();
    const svc = new ReactionService(repo);
    await expect(svc.upsertReaction('c1', 'u1', 'HEART')).rejects.toBeInstanceOf(InvalidReactionEmojiError);
    expect(repo.upsert).not.toHaveBeenCalled();
  });

  it('removes a reaction and returns updated summary', async () => {
    const repo = makeRepo();
    const svc = new ReactionService(repo);
    const result = await svc.removeReaction('c1', 'u1');
    expect(repo.delete).toHaveBeenCalledWith('c1', 'u1');
    expect(result).toEqual(emptySummary);
  });

  it('returns summary for getSummary', async () => {
    const repo = makeRepo();
    const svc = new ReactionService(repo);
    const result = await svc.getSummary('c1', 'u1');
    expect(repo.getSummary).toHaveBeenCalledWith('c1', 'u1');
    expect(result).toEqual(emptySummary);
  });

  it('accepts all three valid emoji values', async () => {
    const repo = makeRepo();
    const svc = new ReactionService(repo);
    for (const emoji of ['LOVE', 'THUMBSUP', 'QUESTION']) {
      await expect(svc.upsertReaction('c1', 'u1', emoji)).resolves.toBeDefined();
    }
    expect(repo.upsert).toHaveBeenCalledTimes(3);
  });
});
