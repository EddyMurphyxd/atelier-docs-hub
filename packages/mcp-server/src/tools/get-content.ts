import { z } from 'zod';
import type { ToolDefinition } from './types.js';

const shape = {
  id: z.string().uuid().describe('ID of the content to retrieve'),
};

export const getContentTool: ToolDefinition<typeof shape> = {
  name: 'get_content',
  title: 'Get content by ID',
  description:
    'Retrieves a single content item by ID, including title, description, tags, kind, and ownership. Access is filtered by the caller\'s permissions.',
  inputSchema: shape,
  async handler(input, ctx) {
    return ctx.backend.getContent(ctx.apiKey, input.id);
  },
};
