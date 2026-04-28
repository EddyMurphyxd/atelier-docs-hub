import type { PrismaClient } from '@ai-content/db';
import { PrismaAnalysisRepository } from './repositories/prisma-analysis.repository.js';
import { PgBossQueue } from './queue/pg-boss.queue.js';
import { BedrockAnalysisWorker } from './bedrock/bedrock-analysis.worker.js';
import { EnqueueAnalysisUseCase } from '../../application/analysis/enqueue-analysis.use-case.js';
import { GetAnalysisUseCase } from '../../application/analysis/get-analysis.use-case.js';
import type { IS3Client } from '../../domain/content/ports/s3-client.js';
import { logger } from '../logging/logger.js';

export interface AnalysisDeps {
  enqueue: EnqueueAnalysisUseCase;
  getAnalysis: GetAnalysisUseCase;
  queue: PgBossQueue;
}

export async function composeAnalysis(prisma: PrismaClient, s3: IS3Client): Promise<AnalysisDeps> {
  const repo = new PrismaAnalysisRepository(prisma);
  const databaseUrl = process.env.DATABASE_URL ?? '';
  const queue = new PgBossQueue(databaseUrl);
  const worker = new BedrockAnalysisWorker(repo, s3);

  await queue.start();

  const concurrency = Number(process.env.ANALYSIS_WORKER_CONCURRENCY ?? 2);
  await queue.startWorker((payload) => worker.handle(payload), concurrency);

  logger.info('analysis pipeline ready');

  return {
    enqueue: new EnqueueAnalysisUseCase(repo, queue),
    getAnalysis: new GetAnalysisUseCase(repo),
    queue,
  };
}
