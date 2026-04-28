import { z } from 'zod';
import type { ToolDefinition } from './types.js';

const shape = {
  id: z.string().uuid().describe('ID of the content to update'),
  title: z.string().min(1).max(255).optional().describe('New title'),
  description: z.string().max(2000).optional().describe('New description'),
  tags: z.array(z.string().max(50)).max(20).optional().describe('New tags (replaces existing set)'),
};

export const updateMetadataTool: ToolDefinition<typeof shape> = {
  name: 'update_metadata',
  title: 'Update content metadata',
  description:
    'Updates an existing content item\'s title, description, or tags. Only the fields provided are changed. Caller must own the content or be an admin.',
  inputSchema: shape,
  async handler(input, ctx) {
    const { id, ...patch } = input;
    return ctx.backend.updateMetadata(ctx.apiKey, id, patch);
  },
};
