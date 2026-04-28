import type { Content, Role } from '@ai-content/db';
import type { SearchFilters } from '../value-objects/search-filters.js';
import type { SearchQuery } from '../value-objects/search-query.js';
import type { BrowseCursor, SearchCursor } from '../value-objects/cursor.js';

export interface BrowseInput {
  identity: { userId: string; role: Role };
  filters: SearchFilters;
  cursor: BrowseCursor | null;
  limit: number;
}

export interface SearchInput {
  identity: { userId: string; role: Role };
  q: SearchQuery;
  filters: SearchFilters;
  cursor: SearchCursor | null;
  limit: number;
}

export type SearchHit = Content & { score: number };

export interface BrowseResult {
  items: Content[];
  hasMore: boolean;
}

export interface SearchResult {
  items: SearchHit[];
  hasMore: boolean;
}

export interface ISearchRepository {
  browse(input: BrowseInput): Promise<BrowseResult>;
  search(input: SearchInput): Promise<SearchResult>;
}
