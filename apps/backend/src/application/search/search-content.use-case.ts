import type { Role } from '@ai-content/db';
import type { SearchService } from '../../domain/search/services/search.service.js';
import type { SearchHit } from '../../domain/search/ports/search.repository.js';
import { SearchQuery } from '../../domain/search/value-objects/search-query.js';
import { SearchFilters, type SearchFiltersInput } from '../../domain/search/value-objects/search-filters.js';
import type { Page } from '../../domain/search/value-objects/page.js';

export interface SearchContentInput {
  identity: { userId: string; role: Role };
  q: string;
  filters: SearchFiltersInput;
  cursor?: string;
  limit: number;
}

export class SearchContentUseCase {
  constructor(private readonly service: SearchService) {}

  async execute(input: SearchContentInput): Promise<Page<SearchHit>> {
    const q = SearchQuery.parse(input.q);
    const filters = SearchFilters.parse(input.filters);
    return this.service.search({
      identity: input.identity,
      q,
      filters,
      cursor: input.cursor,
      limit: input.limit,
    });
  }
}
