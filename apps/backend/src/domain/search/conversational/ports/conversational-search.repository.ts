import type { ExtractedFilters } from './llm.port.js';

export interface ConversationalSearchHit {
  id: string;
  title: string;
  kind: string;
  ownerId: string;
  publishedAt: Date | null;
  hybridScore: number;
}

export interface ConversationalSearchPage {
  items: ConversationalSearchHit[];
  nextCursor: string | null;
}

export interface ConversationalSearchInput {
  identity: { userId: string };
  filters: ExtractedFilters;
  queryEmbedding: number[] | null;
  cursor: string | null;
  limit: number;
}

export interface TextSearchInput {
  identity: { userId: string };
  q: string;
  cursor: string | null;
  limit: number;
}

export interface IConversationalSearchRepository {
  hybridSearch(input: ConversationalSearchInput): Promise<ConversationalSearchPage>;
  textSearch(input: TextSearchInput): Promise<ConversationalSearchPage>;
}
