import { describe, it, expect, vi } from 'vitest';
import { GetAnalysisUseCase } from './get-analysis.use-case.js';
import type { IAnalysisRepository, ContentAnalysisRecord } from '../../domain/analysis/ports/analysis.repository.js';

function makeRepo(record: ContentAnalysisRecord | null = null): IAnalysisRepository {
  return {
    create: vi.fn(),
    findByContentId: vi.fn().mockResolvedValue(record),
    setProcessing: vi.fn(),
    setComplete: vi.fn(),
    setFailed: vi.fn(),
    incrementAttempts: vi.fn(),
  };
}

const baseRecord: ContentAnalysisRecord = {
  contentId: 'c1',
  status: 'pending',
  aiDescription: null,
  aiTags: [],
  aiSuggestedTitle: null,
  attempts: 0,
  failureReason: null,
  createdAt: new Date(),
  completedAt: null,
};

describe('GetAnalysisUseCase', () => {
  it('returns unavailable when no record exists', async () => {
    const uc = new GetAnalysisUseCase(makeRepo(null));
    const result = await uc.execute('c1');
    expect(result.status).toBe('unavailable');
    expect(result.result).toBeNull();
  });

  it('returns pending status with null result', async () => {
    const uc = new GetAnalysisUseCase(makeRepo({ ...baseRecord, status: 'pending' }));
    const result = await uc.execute('c1');
    expect(result.status).toBe('pending');
    expect(result.result).toBeNull();
  });

  it('returns processing status with null result', async () => {
    const uc = new GetAnalysisUseCase(makeRepo({ ...baseRecord, status: 'processing' }));
    const result = await uc.execute('c1');
    expect(result.status).toBe('processing');
    expect(result.result).toBeNull();
  });

  it('returns complete status with populated result', async () => {
    const record: ContentAnalysisRecord = {
      ...baseRecord,
      status: 'complete',
      aiDescription: 'A cat sitting on a mat.',
      aiTags: ['cat', 'animal'],
      aiSuggestedTitle: 'Cat on Mat',
      completedAt: new Date(),
    };
    const uc = new GetAnalysisUseCase(makeRepo(record));
    const result = await uc.execute('c1');
    expect(result.status).toBe('complete');
    expect(result.result?.description).toBe('A cat sitting on a mat.');
    expect(result.result?.tags).toEqual(['cat', 'animal']);
    expect(result.result?.suggestedTitle).toBe('Cat on Mat');
  });

  it('returns failed status with failure reason', async () => {
    const record: ContentAnalysisRecord = {
      ...baseRecord,
      status: 'failed',
      failureReason: 'Bedrock throttled',
    };
    const uc = new GetAnalysisUseCase(makeRepo(record));
    const result = await uc.execute('c1');
    expect(result.status).toBe('failed');
    expect(result.result).toBeNull();
    expect(result.reason).toBe('Bedrock throttled');
  });
});
