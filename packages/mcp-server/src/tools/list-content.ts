import { z } from 'zod';
import type { ToolDefinition } from './types.js';

const shape = {
  cursor: z.string().optional().describe('Opaque pagination cursor from a previous response'),
  limit: z.number().int().min(1).max(100).optional().describe('Maximum items per page (default 20)'),
  tag: z.string().optional().describe('Filter results to a single tag'),
  kind: z.enum(['IMAGE', 'DOCUMENT', 'CODE', 'TEXT', 'MARKDOWN']).optional().describe('Filter by content kind'),
};

export const listContentTool: ToolDefinition<typeof shape> = {
  name: 'list_content',
  title: 'List (browse) content',
  description:
    'Lists accessible published content in reverse chronological order. Supports pagination and optional tag/kind filters. Use this when the user wants to browse without a search query.',
  inputSchema: shape,
  async handler(input, ctx) {
    return ctx.backend.browse(ctx.apiKey, input);
  },
};
