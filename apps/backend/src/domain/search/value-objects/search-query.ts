import { InvalidSearchQueryError } from '../errors/index.js';

export class SearchQuery {
  private constructor(public readonly value: string) {}

  static parse(raw: unknown): SearchQuery {
    if (typeof raw !== 'string') {
      throw new InvalidSearchQueryError('q must be a string');
    }
    const trimmed = raw.trim();
    if (trimmed.length < 1) {
      throw new InvalidSearchQueryError('q must be at least 1 character');
    }
    if (trimmed.length > 200) {
      throw new InvalidSearchQueryError('q must be at most 200 characters');
    }
    return new SearchQuery(trimmed);
  }
}
