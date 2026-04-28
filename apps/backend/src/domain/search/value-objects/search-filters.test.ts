import { describe, it, expect } from 'vitest';
import { SearchFilters } from './search-filters.js';
import { InvalidSearchQueryError } from '../errors/index.js';

const VALID_UUID = '11111111-2222-3333-4444-555555555555';

describe('SearchFilters', () => {
  it('parses an empty input to all-null filters', () => {
    const f = SearchFilters.parse({});
    expect(f.kind).toBeNull();
    expect(f.ownerId).toBeNull();
    expect(f.tags).toBeNull();
    expect(f.publishedAfter).toBeNull();
    expect(f.publishedBefore).toBeNull();
  });

  it('parses kind when valid', () => {
    expect(SearchFilters.parse({ kind: 'IMAGE' }).kind).toBe('IMAGE');
    expect(SearchFilters.parse({ kind: 'TEXT' }).kind).toBe('TEXT');
  });

  it('rejects an unknown kind', () => {
    expect(() => SearchFilters.parse({ kind: 'VIDEO' })).toThrow(InvalidSearchQueryError);
  });

  it('parses a valid UUID owner', () => {
    expect(SearchFilters.parse({ ownerId: VALID_UUID }).ownerId).toBe(VALID_UUID);
  });

  it('rejects a non-UUID owner', () => {
    expect(() => SearchFilters.parse({ ownerId: 'not-a-uuid' })).toThrow(InvalidSearchQueryError);
  });

  it('parses csv tags', () => {
    const f = SearchFilters.parse({ tags: 'a, b ,c' });
    expect(f.tags).toEqual(['a', 'b', 'c']);
  });

  it('parses array tags', () => {
    const f = SearchFilters.parse({ tags: ['x', 'y'] });
    expect(f.tags).toEqual(['x', 'y']);
  });

  it('rejects more than 10 tags', () => {
    const tags = Array.from({ length: 11 }, (_, i) => `t${i}`).join(',');
    expect(() => SearchFilters.parse({ tags })).toThrow(InvalidSearchQueryError);
  });

  it('rejects a tag over 50 characters', () => {
    expect(() => SearchFilters.parse({ tags: 'a'.repeat(51) })).toThrow(InvalidSearchQueryError);
  });

  it('parses ISO 8601 dates', () => {
    const f = SearchFilters.parse({
      publishedAfter: '2026-01-01T00:00:00Z',
      publishedBefore: '2026-12-31T23:59:59Z',
    });
    expect(f.publishedAfter?.toISOString()).toBe('2026-01-01T00:00:00.000Z');
    expect(f.publishedBefore?.toISOString()).toBe('2026-12-31T23:59:59.000Z');
  });

  it('rejects an invalid ISO date', () => {
    expect(() => SearchFilters.parse({ publishedAfter: 'not-a-date' })).toThrow(InvalidSearchQueryError);
  });

  it('rejects publishedAfter > publishedBefore', () => {
    expect(() =>
      SearchFilters.parse({
        publishedAfter: '2026-12-01T00:00:00Z',
        publishedBefore: '2026-01-01T00:00:00Z',
      }),
    ).toThrow(InvalidSearchQueryError);
  });
});
