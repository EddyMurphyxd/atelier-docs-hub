import { z } from 'zod';
import type { ToolDefinition } from './types.js';

const turnSchema = z.object({
  query: z.string(),
  extractedFilters: z.unknown().nullable(),
  clarification: z.string().nullable(),
});

const shape = {
  query: z
    .string()
    .min(1)
    .max(2000)
    .describe('Natural language search query (e.g. "Python scripts from last week")'),
  sessionContext: z
    .array(turnSchema)
    .max(20)
    .optional()
    .describe('Prior conversation turns for multi-turn refinement (optional)'),
  cursor: z.string().optional().describe('Pagination cursor from a previous response'),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .describe('Maximum results per page (default 10)'),
};

export const conversationalSearchTool: ToolDefinition<typeof shape> = {
  name: 'conversational_search',
  title: 'Conversational search',
  description:
    'Search the AI content platform using a natural language query. ' +
    'An AI model understands your intent and returns ranked, access-filtered results. ' +
    'Supports multi-turn refinement via sessionContext. ' +
    'Prefer this over search_content when the query is conversational or complex.',
  inputSchema: shape,
  async handler(input, ctx) {
    return ctx.backend.conversationalSearch(ctx.apiKey, input);
  },
};
