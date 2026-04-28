import type { ContentKind } from '@ai-content/db';
import type { IAnalysisRepository } from '../../domain/analysis/ports/analysis.repository.js';
import type { IAnalysisQueue } from '../../domain/analysis/ports/analysis.queue.js';
import { logger } from '../../infrastructure/logging/logger.js';

export class EnqueueAnalysisUseCase {
  constructor(
    private readonly repo: IAnalysisRepository,
    private readonly queue: IAnalysisQueue,
  ) {}

  async execute(
    contentId: string,
    s3Key: string,
    mimeType: string,
    contentKind: ContentKind,
  ): Promise<void> {
    await this.repo.create(contentId);
    await this.queue
      .enqueue({ contentId, s3Key, mimeType, contentKind })
      .catch((err) => logger.warn({ err, contentId }, 'Failed to enqueue analysis job'));
  }
}
