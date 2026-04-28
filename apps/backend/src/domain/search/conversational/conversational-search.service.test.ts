import { describe, it, expect, vi } from 'vitest';
import { ConversationalSearchService } from './conversational-search.service.js';
import type { ILLMPort, ParseResult, ConversationTurnSummary } from './ports/llm.port.js';
import type {
  IConversationalSearchRepository,
  ConversationalSearchInput,
  ConversationalSearchPage,
  TextSearchInput,
} from './ports/conversational-search.repository.js';

const UUID_A = 'aaaaaaaa-1111-2222-3333-444444444444';

const makeHit = (id = UUID_A) => ({
  id,
  title: 'Test Content',
  kind: 'TEXT',
  ownerId: 'owner-1',
  publishedAt: new Date('2026-04-01T10:00:00.000Z'),
  hybridScore: 0.75,
});

class FakeLLM implements ILLMPort {
  result: ParseResult = {
    kind: 'filters',
    filters: { keywords: ['test'], contentType: null, authorName: null, tags: [], dateRange: null },
  };
  calls: Array<{ query: string; context: ConversationTurnSummary[] }> = [];
  async parseQuery(query: string, context: ConversationTurnSummary[]): Promise<ParseResult> {
    this.calls.push({ query, context });
    return this.result;
  }
}

class FakeRepo implements IConversationalSearchRepository {
  hybridPage: ConversationalSearchPage = { items: [makeHit()], nextCursor: null };
  textPage: ConversationalSearchPage = { items: [], nextCursor: null };
  hybridCalls: ConversationalSearchInput[] = [];
  textCalls: TextSearchInput[] = [];
  async hybridSearch(input: ConversationalSearchInput): Promise<ConversationalSearchPage> {
    this.hybridCalls.push(input);
    return this.hybridPage;
  }
  async textSearch(input: TextSearchInput): Promise<ConversationalSearchPage> {
    this.textCalls.push(input);
    return this.textPage;
  }
}

describe('ConversationalSearchService.search', () => {
  it('returns results when LLM returns filters', async () => {
    const llm = new FakeLLM();
    const repo = new FakeRepo();
    const svc = new ConversationalSearchService(llm, repo);

    const result = await svc.search({
      query: 'python scripts',
      sessionContext: [],
      userId: 'user-1',
      cursor: null,
      limit: 10,
    });

    expect(result.clarification).toBeNull();
    expect(result.results).toHaveLength(1);
    expect(result.results[0]?.id).toBe(UUID_A);
    expect(result.fallback).toBe(false);
  });

  it('returns clarification when LLM requests it', async () => {
    const llm = new FakeLLM();
    llm.result = { kind: 'clarification', clarification: 'What format do you mean?' };
    const repo = new FakeRepo();
    const svc = new ConversationalSearchService(llm, repo);

    const result = await svc.search({
      query: 'stuff',
      sessionContext: [],
      userId: 'user-1',
      cursor: null,
      limit: 10,
    });

    expect(result.clarification).toBe('What format do you mean?');
    expect(result.results).toHaveLength(0);
    expect(repo.hybridCalls).toHaveLength(0);
  });

  it('falls back to textSearch when hybridSearch throws', async () => {
    const llm = new FakeLLM();
    const repo = new FakeRepo();
    repo.textPage = { items: [makeHit()], nextCursor: null };
    vi.spyOn(repo, 'hybridSearch').mockRejectedValue(new Error('pgvector unavailable'));
    const svc = new ConversationalSearchService(llm, repo);

    const result = await svc.search({
      query: 'python scripts',
      sessionContext: [],
      userId: 'user-1',
      cursor: null,
      limit: 10,
    });

    expect(result.fallback).toBe(true);
    expect(result.results).toHaveLength(1);
    expect(repo.textCalls).toHaveLength(1);
  });

  it('passes sessionContext to LLM', async () => {
    const llm = new FakeLLM();
    const repo = new FakeRepo();
    const svc = new ConversationalSearchService(llm, repo);
    const context: ConversationTurnSummary[] = [
      { query: 'previous query', extractedFilters: null, clarification: null },
    ];

    await svc.search({
      query: 'refined query',
      sessionContext: context,
      userId: 'user-1',
      cursor: null,
      limit: 10,
    });

    expect(llm.calls[0]?.context).toEqual(context);
  });

  it('generates a non-empty turnId each call', async () => {
    const llm = new FakeLLM();
    const repo = new FakeRepo();
    const svc = new ConversationalSearchService(llm, repo);

    const r1 = await svc.search({ query: 'q1', sessionContext: [], userId: 'u', cursor: null, limit: 10 });
    const r2 = await svc.search({ query: 'q2', sessionContext: [], userId: 'u', cursor: null, limit: 10 });

    expect(r1.turnId).toBeTruthy();
    expect(r2.turnId).toBeTruthy();
    expect(r1.turnId).not.toBe(r2.turnId);
  });
});
