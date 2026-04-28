import type { PrismaClient } from '@ai-content/db';
import { PrismaSearchRepository } from './repositories/prisma-search.repository.js';
import { SearchService } from '../../domain/search/services/search.service.js';
import { BrowseContentUseCase } from '../../application/search/browse-content.use-case.js';
import { SearchContentUseCase } from '../../application/search/search-content.use-case.js';
import type { SearchRoutesDeps } from '../../api/search/search.routes.js';
import { PrismaConversationalSearchRepository } from './repositories/prisma-conversational-search.repository.js';
import { ConversationalSearchService } from '../../domain/search/conversational/conversational-search.service.js';
import { ConversationalSearchUseCase } from '../../application/search/conversational-search.use-case.js';
import { BedrockLLMAdapter } from '../bedrock/bedrock-llm.adapter.js';
import { MockLLMAdapter } from '../bedrock/mock-llm.adapter.js';
import type { ConversationalSearchRoutesDeps } from '../../api/search/conversational-search.routes.js';

export interface SearchDeps {
  routes: SearchRoutesDeps;
  conversationalRoutes: ConversationalSearchRoutesDeps;
}

export function composeSearch(prisma: PrismaClient): SearchDeps {
  const repo = new PrismaSearchRepository(prisma);
  const service = new SearchService(repo);
  const browse = new BrowseContentUseCase(service);
  const search = new SearchContentUseCase(service);

  const llm = process.env.BEDROCK_SEARCH_MODEL
    ? new BedrockLLMAdapter()
    : new MockLLMAdapter();
  const conversationalRepo = new PrismaConversationalSearchRepository(prisma);
  const conversationalService = new ConversationalSearchService(llm, conversationalRepo);
  const conversationalSearch = new ConversationalSearchUseCase(conversationalService);

  return {
    routes: { browse, search },
    conversationalRoutes: { conversationalSearch },
  };
}
