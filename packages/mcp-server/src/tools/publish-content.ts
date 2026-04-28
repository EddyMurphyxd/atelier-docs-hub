import { z } from 'zod';
import type { ToolDefinition } from './types.js';

const shape = {
  id: z.string().uuid().describe('ID of the draft content to publish'),
};

export const publishContentTool: ToolDefinition<typeof shape> = {
  name: 'publish_content',
  title: 'Publish content',
  description:
    'Publishes a previously uploaded draft by its ID. After publishing, the content becomes discoverable via search and browse.',
  inputSchema: shape,
  async handler(input, ctx) {
    return ctx.backend.publishContent(ctx.apiKey, input.id);
  },
};
