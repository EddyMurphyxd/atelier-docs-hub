import type { ZodRawShape } from 'zod';
import type { ToolDefinition } from './types.js';
import { publishContentTool } from './publish-content.js';
import { getContentTool } from './get-content.js';
import { getLinkTool } from './get-link.js';
import { listContentTool } from './list-content.js';
import { searchContentTool } from './search-content.js';
import { updateMetadataTool } from './update-metadata.js';
import { getConnectionConfigTool } from './get-connection-config.js';
import { conversationalSearchTool } from './conversational-search.js';
import { describeContentTool } from './describe-content.js';

export type AnyToolDefinition = ToolDefinition<ZodRawShape>;

// Ordering is deliberate: search/list first so LLMs prefer read-before-write.
export const toolRegistry: readonly AnyToolDefinition[] = [
  conversationalSearchTool,
  searchContentTool,
  listContentTool,
  getContentTool,
  describeContentTool,
  getLinkTool,
  publishContentTool,
  updateMetadataTool,
  getConnectionConfigTool,
] as readonly AnyToolDefinition[];

export type { ToolDefinition } from './types.js';
