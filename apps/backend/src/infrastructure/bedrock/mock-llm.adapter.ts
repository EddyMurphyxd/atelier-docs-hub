import type { ILLMPort, ParseResult, ConversationTurnSummary } from '../../domain/search/conversational/ports/llm.port.js';

export class MockLLMAdapter implements ILLMPort {
  async parseQuery(query: string, _context: ConversationTurnSummary[]): Promise<ParseResult> {
    if (query.trim().length < 3) {
      return { kind: 'clarification', clarification: 'Could you be more specific about what you are looking for?' };
    }
    return {
      kind: 'filters',
      filters: {
        keywords: query.split(/\s+/).filter((w) => w.length > 2),
        contentType: null,
        authorName: null,
        tags: [],
        dateRange: null,
      },
    };
  }
}
