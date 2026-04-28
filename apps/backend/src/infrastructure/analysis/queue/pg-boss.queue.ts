import PgBoss from 'pg-boss';
import type { AnalysisJobPayload, IAnalysisQueue } from '../../../domain/analysis/ports/analysis.queue.js';
import { logger } from '../../logging/logger.js';

const QUEUE_NAME = 'content-analysis';

export class PgBossQueue implements IAnalysisQueue {
  private boss: PgBoss;

  constructor(databaseUrl: string) {
    // RDS requires TLS — pg-boss uses pg under the hood and won't infer ssl
    // from `?sslmode=require` reliably across versions, so set it explicitly
    // when not running against localhost.
    const isLocal = /(?:@|\/\/)(localhost|127\.0\.0\.1|host\.docker\.internal)\b/.test(databaseUrl);
    const ssl = !isLocal && process.env.PGSSL !== 'disable'
      ? { rejectUnauthorized: false }
      : undefined;
    this.boss = new PgBoss({ connectionString: databaseUrl, schema: 'pgboss', ssl });
    this.boss.on('error', (err: Error) => logger.error({ err }, 'pg-boss error'));
  }

  async start(): Promise<void> {
    await this.boss.start();
    // pg-boss v10 requires queues to be created explicitly before send/work.
    // v9 used to auto-create, but v10 silently drops messages for unknown queues.
    await this.boss.createQueue(QUEUE_NAME, {
      name: QUEUE_NAME,
      policy: 'singleton',
      retryLimit: 3,
      retryDelay: 30,
      retryBackoff: true,
    });
    logger.info('pg-boss started');
  }

  async enqueue(payload: AnalysisJobPayload): Promise<void> {
    await this.boss.send(QUEUE_NAME, payload, {
      singletonKey: payload.contentId,
    });
  }

  async startWorker(
    handler: (payload: AnalysisJobPayload) => Promise<void>,
    concurrency = 2,
  ): Promise<void> {
    await this.boss.work<AnalysisJobPayload>(
      QUEUE_NAME,
      { batchSize: concurrency },
      async (jobs) => {
        await Promise.all(jobs.map((job) => handler(job.data)));
      },
    );
    logger.info({ concurrency }, 'analysis worker registered');
  }

  async stop(): Promise<void> {
    await this.boss.stop();
  }
}
