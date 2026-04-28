import { describe, it, expect, vi } from 'vitest';
import { EnqueueAnalysisUseCase } from './enqueue-analysis.use-case.js';
import type { IAnalysisRepository } from '../../domain/analysis/ports/analysis.repository.js';
import type { IAnalysisQueue } from '../../domain/analysis/ports/analysis.queue.js';

function makeRepo(): IAnalysisRepository {
  return {
    create: vi.fn().mockResolvedValue(undefined),
    findByContentId: vi.fn(),
    setProcessing: vi.fn(),
    setComplete: vi.fn(),
    setFailed: vi.fn(),
    incrementAttempts: vi.fn(),
  };
}

function makeQueue(fail = false): IAnalysisQueue {
  return {
    enqueue: fail
      ? vi.fn().mockRejectedValue(new Error('pg-boss down'))
      : vi.fn().mockResolvedValue(undefined),
    startWorker: vi.fn(),
    stop: vi.fn(),
  };
}

describe('EnqueueAnalysisUseCase', () => {
  it('creates a DB record and enqueues the job', async () => {
    const repo = makeRepo();
    const queue = makeQueue();
    const uc = new EnqueueAnalysisUseCase(repo, queue);

    await uc.execute('c1', 'content/c1/file.png', 'image/png', 'IMAGE');

    expect(repo.create).toHaveBeenCalledWith('c1');
    expect(queue.enqueue).toHaveBeenCalledWith(
      expect.objectContaining({ contentId: 'c1', s3Key: 'content/c1/file.png' }),
    );
  });

  it('does not throw when queue.enqueue fails (fire-and-forget)', async () => {
    const repo = makeRepo();
    const queue = makeQueue(true);
    const uc = new EnqueueAnalysisUseCase(repo, queue);

    await expect(uc.execute('c1', 'content/c1/file.png', 'image/png', 'IMAGE')).resolves.not.toThrow();
    expect(repo.create).toHaveBeenCalledWith('c1');
  });
});
