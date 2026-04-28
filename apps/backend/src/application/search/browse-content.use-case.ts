import type { Content, Role } from '@ai-content/db';
import type { SearchService } from '../../domain/search/services/search.service.js';
import { SearchFilters, type SearchFiltersInput } from '../../domain/search/value-objects/search-filters.js';
import type { Page } from '../../domain/search/value-objects/page.js';

export interface BrowseInput {
  identity: { userId: string; role: Role };
  filters: SearchFiltersInput;
  cursor?: string;
  limit: number;
}

export class BrowseContentUseCase {
  constructor(private readonly service: SearchService) {}

  async execute(input: BrowseInput): Promise<Page<Content>> {
    const filters = SearchFilters.parse(input.filters);
    return this.service.browse({
      identity: input.identity,
      filters,
      cursor: input.cursor,
      limit: input.limit,
    });
  }
}
