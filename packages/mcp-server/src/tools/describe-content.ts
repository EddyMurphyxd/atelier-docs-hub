import { z } from 'zod';
import { BackendError } from '../backend/client.js';
import { mcpTextResponse } from './mcp-error.js';
import type { ToolDefinition } from './types.js';

const shape = {
  id: z.string().describe('Content item ID to retrieve AI analysis for'),
};

export const describeContentTool: ToolDefinition<typeof shape> = {
  name: 'describe_content',
  title: 'Describe content (AI analysis)',
  description:
    'Returns the AI-generated description, tags, and suggested title for a content item. ' +
    'Use this to summarise or reason about content without retrieving the full file. ' +
    'If analysis is still running, retry after a few seconds.',
  inputSchema: shape,
  async handler(input, ctx) {
    let analysis;
    try {
      analysis = await ctx.backend.getAnalysis(ctx.apiKey, input.id);
    } catch (err) {
      if (err instanceof BackendError) {
        if (err.status === 403 || err.status === 401) {
          return mcpTextResponse('You do not have access to this content item.');
        }
        if (err.status === 404) {
          return mcpTextResponse('Content item not found.');
        }
      }
      return mcpTextResponse('Unable to retrieve analysis at this time.');
    }

    switch (analysis.status) {
      case 'pending':
      case 'processing':
        return mcpTextResponse(
          'Analysis is still in progress for this content item. Try again in a few seconds.',
        );
      case 'failed':
      case 'unavailable':
        return mcpTextResponse('AI analysis is not available for this content item.');
      case 'complete': {
        const r = analysis.result!;
        const tags = r.tags.length > 0 ? r.tags.join(', ') : '(none)';
        return mcpTextResponse(
          `Suggested title: ${r.suggestedTitle}\n\nDescription: ${r.description}\n\nTags: ${tags}`,
        );
      }
    }
  },
};
