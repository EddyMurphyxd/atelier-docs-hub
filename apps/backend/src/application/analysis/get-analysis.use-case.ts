import type { IAnalysisRepository } from '../../domain/analysis/ports/analysis.repository.js';

export interface AnalysisResult {
  status: 'pending' | 'processing' | 'complete' | 'failed' | 'unavailable';
  result: { description: string; tags: string[]; suggestedTitle: string } | null;
  reason?: string;
}

export class GetAnalysisUseCase {
  constructor(private readonly repo: IAnalysisRepository) {}

  async execute(contentId: string): Promise<AnalysisResult> {
    const record = await this.repo.findByContentId(contentId);
    if (!record) {
      return { status: 'unavailable', result: null };
    }
    if (record.status === 'complete') {
      return {
        status: 'complete',
        result: {
          description: record.aiDescription ?? '',
          tags: record.aiTags,
          suggestedTitle: record.aiSuggestedTitle ?? '',
        },
      };
    }
    if (record.status === 'failed') {
      return { status: 'failed', result: null, reason: record.failureReason ?? undefined };
    }
    return { status: record.status, result: null };
  }
}
