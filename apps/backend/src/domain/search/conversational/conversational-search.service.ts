import type { ILLMPort, ConversationTurnSummary, ExtractedFilters } from './ports/llm.port.js';
import type { IConversationalSearchRepository, ConversationalSearchHit } from './ports/conversational-search.repository.js';
import { logger } from '../../../infrastructure/logging/logger.js';

export interface ConversationalSearchRequest {
  query: string;
  sessionContext: ConversationTurnSummary[];
  userId: string;
  cursor: string | null;
  limit: number;
}

export interface ConversationalSearchResponse {
  turnId: string;
  results: ConversationalSearchHit[];
  clarification: string | null;
  nextCursor: string | null;
  fallback: boolean;
  summary: string | null;
}

export class ConversationalSearchService {
  constructor(
    private readonly llm: ILLMPort,
    private readonly repo: IConversationalSearchRepository,
  ) {}

  async search(req: ConversationalSearchRequest): Promise<ConversationalSearchResponse> {
    const turnId = crypto.randomUUID();
    const identity = { userId: req.userId };

    const parseResult = await this.llm.parseQuery(req.query, req.sessionContext);

    if (parseResult.kind === 'clarification') {
      return {
        turnId,
        results: [],
        clarification: parseResult.clarification,
        nextCursor: null,
        fallback: false,
        summary: 'Please clarify your query.',
      };
    }

    const filters = parseResult.filters;

    let page;
    let fallback = false;

    try {
      page = await this.repo.hybridSearch({
        identity,
        filters,
        queryEmbedding: null,
        cursor: req.cursor,
        limit: req.limit,
      });
    } catch (err) {
      logger.warn({ err }, 'hybrid search failed, falling back to text search');
      fallback = true;
      page = await this.repo.textSearch({
        identity,
        q: req.query,
        cursor: req.cursor,
        limit: req.limit,
      });
    }

    const count = page.items.length;
    const summary = fallback
      ? `Found ${count} result${count !== 1 ? 's' : ''} (plain text search — AI unavailable).`
      : `Found ${count} result${count !== 1 ? 's' : ''} for your query.`;

    return {
      turnId,
      results: page.items,
      clarification: null,
      nextCursor: page.nextCursor,
      fallback,
      summary,
    };
  }

  private buildSummary(filters: ExtractedFilters, count: number, fallback: boolean): string {
    if (fallback) return `Found ${count} result${count !== 1 ? 's' : ''} (plain text search — AI unavailable).`;
    return `Found ${count} result${count !== 1 ? 's' : ''} for your query.`;
  }
}
