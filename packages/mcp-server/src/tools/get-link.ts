import { z } from 'zod';
import type { ToolDefinition } from './types.js';

const shape = {
  id: z.string().uuid().describe('ID of the content to get a viewable link for'),
};

export const getLinkTool: ToolDefinition<typeof shape> = {
  name: 'get_link',
  title: 'Get UI link to content',
  description:
    'Returns a direct URL to view the content in the web application. Use this when the user wants to open or share a piece of content.',
  inputSchema: shape,
  async handler(input, ctx) {
    const url = `${ctx.frontendBaseUrl}/content/${input.id}`;
    return { url };
  },
};
