import { describe, it, expect } from 'vitest';
import type { Content } from '@ai-content/db';
import { Role } from '@ai-content/db';
import { SearchService } from './search.service.js';
import { SearchQuery } from '../value-objects/search-query.js';
import { SearchFilters } from '../value-objects/search-filters.js';
import { Cursor } from '../value-objects/cursor.js';
import type {
  BrowseInput,
  BrowseResult,
  ISearchRepository,
  SearchHit,
  SearchInput,
  SearchResult,
} from '../ports/search.repository.js';

const UUID_A = 'aaaaaaaa-1111-2222-3333-444444444444';
const UUID_B = 'bbbbbbbb-1111-2222-3333-444444444444';
const PUB_A = new Date('2026-04-01T10:00:00.000Z');
const PUB_B = new Date('2026-04-02T10:00:00.000Z');

function makeContent(id: string, publishedAt: Date | null): Content {
  return {
    id,
    title: 't',
    description: null,
    tags: [],
    kind: 'TEXT',
    s3Key: 's',
    mimeType: 'text/plain',
    sizeBytes: 1,
    checksum: 'c',
    embeddingPending: false,
    visibility: 'PRIVATE',
    ownerId: 'owner',
    publishedAt,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

class FakeRepo implements ISearchRepository {
  browseCalls: BrowseInput[] = [];
  searchCalls: SearchInput[] = [];
  constructor(
    private readonly browseResult: BrowseResult,
    private readonly searchResult: SearchResult,
  ) {}
  async browse(input: BrowseInput): Promise<BrowseResult> {
    this.browseCalls.push(input);
    return this.browseResult;
  }
  async search(input: SearchInput): Promise<SearchResult> {
    this.searchCalls.push(input);
    return this.searchResult;
  }
}

describe('SearchService.browse', () => {
  it('returns nextCursor=null when hasMore is false', async () => {
    const repo = new FakeRepo(
      { items: [makeContent(UUID_A, PUB_A)], hasMore: false },
      { items: [], hasMore: false },
    );
    const svc = new SearchService(repo);
    const page = await svc.browse({
      identity: { userId: 'u', role: Role.REVIEWER },
      filters: SearchFilters.parse({}),
      limit: 20,
    });
    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toBeNull();
  });

  it('encodes a browse cursor when hasMore is true', async () => {
    const repo = new FakeRepo(
      { items: [makeContent(UUID_A, PUB_A), makeContent(UUID_B, PUB_B)], hasMore: true },
      { items: [], hasMore: false },
    );
    const svc = new SearchService(repo);
    const page = await svc.browse({
      identity: { userId: 'u', role: Role.REVIEWER },
      filters: SearchFilters.parse({}),
      limit: 2,
    });
    expect(page.nextCursor).not.toBeNull();
    const decoded = Cursor.decodeBrowse(page.nextCursor!);
    expect(decoded.id).toBe(UUID_B);
    expect(decoded.publishedAt.toISOString()).toBe(PUB_B.toISOString());
  });

  it('decodes the incoming cursor and forwards it to the repo', async () => {
    const repo = new FakeRepo({ items: [], hasMore: false }, { items: [], hasMore: false });
    const svc = new SearchService(repo);
    const cursor = Cursor.encodeBrowse({ publishedAt: PUB_A, id: UUID_A });
    await svc.browse({
      identity: { userId: 'u', role: Role.REVIEWER },
      filters: SearchFilters.parse({}),
      cursor,
      limit: 20,
    });
    expect(repo.browseCalls[0]?.cursor).toEqual({ publishedAt: PUB_A, id: UUID_A });
  });

  it('returns null cursor when last item lacks publishedAt', async () => {
    const repo = new FakeRepo(
      { items: [makeContent(UUID_A, null)], hasMore: true },
      { items: [], hasMore: false },
    );
    const svc = new SearchService(repo);
    const page = await svc.browse({
      identity: { userId: 'u', role: Role.REVIEWER },
      filters: SearchFilters.parse({}),
      limit: 20,
    });
    expect(page.nextCursor).toBeNull();
  });
});

describe('SearchService.search', () => {
  it('encodes a search cursor with score, publishedAt, id', async () => {
    const hit: SearchHit = { ...makeContent(UUID_B, PUB_B), score: 0.42 };
    const repo = new FakeRepo(
      { items: [], hasMore: false },
      { items: [{ ...makeContent(UUID_A, PUB_A), score: 0.88 }, hit], hasMore: true },
    );
    const svc = new SearchService(repo);
    const page = await svc.search({
      identity: { userId: 'u', role: Role.REVIEWER },
      q: SearchQuery.parse('hello'),
      filters: SearchFilters.parse({}),
      limit: 2,
    });
    expect(page.nextCursor).not.toBeNull();
    const decoded = Cursor.decodeSearch(page.nextCursor!);
    expect(decoded.id).toBe(UUID_B);
    expect(decoded.score).toBeCloseTo(0.42, 6);
    expect(decoded.publishedAt.toISOString()).toBe(PUB_B.toISOString());
  });

  it('forwards a decoded search cursor to the repo', async () => {
    const repo = new FakeRepo({ items: [], hasMore: false }, { items: [], hasMore: false });
    const svc = new SearchService(repo);
    const cursor = Cursor.encodeSearch({ score: 0.5, publishedAt: PUB_A, id: UUID_A });
    await svc.search({
      identity: { userId: 'u', role: Role.REVIEWER },
      q: SearchQuery.parse('hello'),
      filters: SearchFilters.parse({}),
      cursor,
      limit: 20,
    });
    const passed = repo.searchCalls[0]?.cursor;
    expect(passed?.id).toBe(UUID_A);
    expect(passed?.score).toBeCloseTo(0.5, 6);
  });
});
