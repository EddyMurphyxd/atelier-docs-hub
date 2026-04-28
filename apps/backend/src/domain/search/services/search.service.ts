import type { Content, Role } from '@ai-content/db';
import type {
  ISearchRepository,
  SearchHit,
} from '../ports/search.repository.js';
import { SearchQuery } from '../value-objects/search-query.js';
import { SearchFilters } from '../value-objects/search-filters.js';
import { Cursor } from '../value-objects/cursor.js';
import type { Page } from '../value-objects/page.js';

export interface BrowseRequest {
  identity: { userId: string; role: Role };
  filters: SearchFilters;
  cursor?: string;
  limit: number;
}

export interface SearchRequest {
  identity: { userId: string; role: Role };
  q: SearchQuery;
  filters: SearchFilters;
  cursor?: string;
  limit: number;
}

export class SearchService {
  constructor(private readonly repo: ISearchRepository) {}

  async browse(req: BrowseRequest): Promise<Page<Content>> {
    const cursor = req.cursor ? Cursor.decodeBrowse(req.cursor) : null;
    const result = await this.repo.browse({
      identity: req.identity,
      filters: req.filters,
      cursor,
      limit: req.limit,
    });

    const last = result.items[result.items.length - 1];
    const nextCursor =
      result.hasMore && last && last.publishedAt
        ? Cursor.encodeBrowse({ publishedAt: last.publishedAt, id: last.id })
        : null;

    return { items: result.items, nextCursor };
  }

  async search(req: SearchRequest): Promise<Page<SearchHit>> {
    const cursor = req.cursor ? Cursor.decodeSearch(req.cursor) : null;
    const result = await this.repo.search({
      identity: req.identity,
      q: req.q,
      filters: req.filters,
      cursor,
      limit: req.limit,
    });

    const last = result.items[result.items.length - 1];
    const nextCursor =
      result.hasMore && last && last.publishedAt
        ? Cursor.encodeSearch({
            score: last.score,
            publishedAt: last.publishedAt,
            id: last.id,
          })
        : null;

    return { items: result.items, nextCursor };
  }
}
