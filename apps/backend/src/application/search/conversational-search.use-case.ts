import { z } from 'zod';
import type { ConversationalSearchService } from '../../domain/search/conversational/conversational-search.service.js';
import type { ConversationalSearchResponse } from '../../domain/search/conversational/conversational-search.service.js';
import { ValidationError } from '../../domain/access/errors/index.js';

const conversationTurnSchema = z.object({
  query: z.string(),
  extractedFilters: z.unknown().nullable(),
  clarification: z.string().nullable(),
});

const inputSchema = z.object({
  query: z.string().min(1, 'Query must not be empty').max(2000, 'Query must be 2000 characters or fewer'),
  sessionContext: z.array(conversationTurnSchema).max(20).default([]),
  cursor: z.string().optional().nullable(),
  limit: z.number().int().min(1).max(50).default(10),
});

export type ConversationalSearchInput = z.input<typeof inputSchema> & { userId: string };

export class ConversationalSearchUseCase {
  constructor(private readonly service: ConversationalSearchService) {}

  async execute(raw: ConversationalSearchInput): Promise<ConversationalSearchResponse> {
    const parsed = inputSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.errors.map((e) => e.message).join('; '));
    }

    const { query, sessionContext, cursor, limit } = parsed.data;

    return this.service.search({
      query,
      sessionContext: sessionContext.map((t) => ({
        query: t.query,
        extractedFilters: t.extractedFilters as never,
        clarification: t.clarification,
      })),
      userId: raw.userId,
      cursor: cursor ?? null,
      limit,
    });
  }
}
