export type AnalysisStatus = 'pending' | 'processing' | 'complete' | 'failed';

export interface ContentAnalysisRecord {
  contentId: string;
  status: AnalysisStatus;
  aiDescription: string | null;
  aiTags: string[];
  aiSuggestedTitle: string | null;
  attempts: number;
  failureReason: string | null;
  createdAt: Date;
  completedAt: Date | null;
}

export interface IAnalysisRepository {
  create(contentId: string): Promise<void>;
  findByContentId(contentId: string): Promise<ContentAnalysisRecord | null>;
  setProcessing(contentId: string): Promise<void>;
  setComplete(
    contentId: string,
    result: { description: string; tags: string[]; suggestedTitle: string },
  ): Promise<void>;
  setFailed(contentId: string, reason: string): Promise<void>;
  incrementAttempts(contentId: string): Promise<void>;
}
