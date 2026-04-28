import { z } from 'zod';
import type { ToolDefinition } from './types.js';

const shape = {
  q: z.string().min(1).max(200).describe('Search query — matches title, description, and tags'),
  cursor: z.string().optional().describe('Opaque pagination cursor from a previous response'),
  limit: z.number().int().min(1).max(100).optional().describe('Maximum items per page (default 20)'),
  tag: z.string().optional().describe('Restrict results to a single tag'),
  kind: z.enum(['IMAGE', 'DOCUMENT', 'CODE', 'TEXT', 'MARKDOWN']).optional().describe('Filter by content kind'),
};

export const searchContentTool: ToolDefinition<typeof shape> = {
  name: 'search_content',
  title: 'Search content',
  description:
    'Full-text search over published content (title, description, tags). Results are ranked by trigram similarity and filtered to the caller\'s accessible content. Prefer this over list_content when the user provides a query.',
  inputSchema: shape,
  async handler(input, ctx) {
    return ctx.backend.search(ctx.apiKey, input);
  },
};
