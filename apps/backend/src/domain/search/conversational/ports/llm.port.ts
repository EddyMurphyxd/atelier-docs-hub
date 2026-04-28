export interface ExtractedFilters {
  keywords: string[];
  contentType: 'IMAGE' | 'DOCUMENT' | 'CODE' | 'TEXT' | 'MARKDOWN' | null;
  authorName: string | null;
  tags: string[];
  dateRange: { from: string | null; to: string | null } | null;
}

export interface ClarificationResult {
  clarification: string;
}

export type ParseResult = { kind: 'filters'; filters: ExtractedFilters } | { kind: 'clarification'; clarification: string };

export interface ConversationTurnSummary {
  query: string;
  extractedFilters: ExtractedFilters | null;
  clarification: string | null;
}

export interface ILLMPort {
  parseQuery(
    query: string,
    context: ConversationTurnSummary[],
  ): Promise<ParseResult>;
}
