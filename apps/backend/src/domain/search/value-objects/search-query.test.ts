import { describe, it, expect } from 'vitest';
import { SearchQuery } from './search-query.js';
import { InvalidSearchQueryError } from '../errors/index.js';

describe('SearchQuery', () => {
  it('parses a normal query', () => {
    const q = SearchQuery.parse('hello');
    expect(q.value).toBe('hello');
  });

  it('trims leading and trailing whitespace', () => {
    const q = SearchQuery.parse('  hello world  ');
    expect(q.value).toBe('hello world');
  });

  it('rejects non-string input', () => {
    expect(() => SearchQuery.parse(undefined)).toThrow(InvalidSearchQueryError);
    expect(() => SearchQuery.parse(null)).toThrow(InvalidSearchQueryError);
    expect(() => SearchQuery.parse(42)).toThrow(InvalidSearchQueryError);
    expect(() => SearchQuery.parse({})).toThrow(InvalidSearchQueryError);
  });

  it('rejects empty string', () => {
    expect(() => SearchQuery.parse('')).toThrow(InvalidSearchQueryError);
  });

  it('rejects whitespace-only string', () => {
    expect(() => SearchQuery.parse('   ')).toThrow(InvalidSearchQueryError);
  });

  it('rejects strings over 200 characters', () => {
    const long = 'a'.repeat(201);
    expect(() => SearchQuery.parse(long)).toThrow(InvalidSearchQueryError);
  });

  it('accepts a string of exactly 200 characters', () => {
    const exact = 'a'.repeat(200);
    expect(SearchQuery.parse(exact).value.length).toBe(200);
  });
});
