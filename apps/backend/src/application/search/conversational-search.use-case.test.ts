import { describe, it, expect } from 'vitest';
import { ConversationalSearchUseCase } from './conversational-search.use-case.js';
import type { ConversationalSearchService } from '../../domain/search/conversational/conversational-search.service.js';
import type { ConversationalSearchResponse } from '../../domain/search/conversational/conversational-search.service.js';
import { ValidationError } from '../../domain/access/errors/index.js';

const makeResponse = (): ConversationalSearchResponse => ({
  turnId: 'turn-1',
  results: [],
  clarification: null,
  nextCursor: null,
  fallback: false,
  summary: null,
});

class FakeService {
  calls: Parameters<ConversationalSearchService['search']>[] = [];
  async search(input: Parameters<ConversationalSearchService['search']>[0]): Promise<ConversationalSearchResponse> {
    this.calls.push([input]);
    return makeResponse();
  }
}

describe('ConversationalSearchUseCase', () => {
  it('throws ValidationError for empty query', async () => {
    const svc = new FakeService();
    const uc = new ConversationalSearchUseCase(svc as unknown as ConversationalSearchService);
    await expect(uc.execute({ query: '', userId: 'u' })).rejects.toBeInstanceOf(ValidationError);
  });

  it('throws ValidationError when query exceeds 2000 chars', async () => {
    const svc = new FakeService();
    const uc = new ConversationalSearchUseCase(svc as unknown as ConversationalSearchService);
    await expect(uc.execute({ query: 'a'.repeat(2001), userId: 'u' })).rejects.toBeInstanceOf(ValidationError);
  });

  it('throws ValidationError when limit is out of range', async () => {
    const svc = new FakeService();
    const uc = new ConversationalSearchUseCase(svc as unknown as ConversationalSearchService);
    await expect(uc.execute({ query: 'hello', userId: 'u', limit: 100 })).rejects.toBeInstanceOf(ValidationError);
  });

  it('passes validated input to service', async () => {
    const svc = new FakeService();
    const uc = new ConversationalSearchUseCase(svc as unknown as ConversationalSearchService);
    await uc.execute({ query: 'python scripts', userId: 'user-1', limit: 5 });

    expect(svc.calls).toHaveLength(1);
    const input = svc.calls[0]?.[0];
    expect(input?.query).toBe('python scripts');
    expect(input?.userId).toBe('user-1');
    expect(input?.limit).toBe(5);
  });

  it('applies default limit of 10 when not provided', async () => {
    const svc = new FakeService();
    const uc = new ConversationalSearchUseCase(svc as unknown as ConversationalSearchService);
    await uc.execute({ query: 'hello', userId: 'u' });
    expect(svc.calls[0]?.[0]?.limit).toBe(10);
  });

  it('accepts sessionContext up to 20 turns', async () => {
    const svc = new FakeService();
    const uc = new ConversationalSearchUseCase(svc as unknown as ConversationalSearchService);
    const context = Array.from({ length: 20 }, (_, i) => ({
      query: `query ${i}`,
      extractedFilters: null,
      clarification: null,
    }));
    await expect(uc.execute({ query: 'hello', userId: 'u', sessionContext: context })).resolves.toBeDefined();
  });

  it('throws ValidationError when sessionContext exceeds 20 turns', async () => {
    const svc = new FakeService();
    const uc = new ConversationalSearchUseCase(svc as unknown as ConversationalSearchService);
    const context = Array.from({ length: 21 }, (_, i) => ({
      query: `query ${i}`,
      extractedFilters: null,
      clarification: null,
    }));
    await expect(uc.execute({ query: 'hello', userId: 'u', sessionContext: context })).rejects.toBeInstanceOf(ValidationError);
  });
});
