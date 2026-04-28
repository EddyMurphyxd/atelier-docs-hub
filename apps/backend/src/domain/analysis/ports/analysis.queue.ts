import type { ContentKind } from '@ai-content/db';

export interface AnalysisJobPayload {
  contentId: string;
  s3Key: string;
  mimeType: string;
  contentKind: ContentKind;
}

export interface IAnalysisQueue {
  enqueue(payload: AnalysisJobPayload): Promise<void>;
  startWorker(
    handler: (payload: AnalysisJobPayload) => Promise<void>,
    concurrency?: number,
  ): Promise<void>;
  stop(): Promise<void>;
}
