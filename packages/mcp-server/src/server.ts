import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { toolRegistry } from './tools/index.js';
import type { ToolContext } from './tools/types.js';
import type { BackendClient } from './backend/client.js';
import { BackendError } from './backend/client.js';

export interface BuildServerOptions {
  backend: BackendClient;
  apiKey: string;
  frontendBaseUrl: string;
  serverInfo?: { name?: string; version?: string };
}

export function buildServer(opts: BuildServerOptions): McpServer {
  const info = {
    name: opts.serverInfo?.name ?? 'ai-content-platform',
    version: opts.serverInfo?.version ?? '0.1.0',
  };
  const server = new McpServer(info);

  const ctx: ToolContext = { backend: opts.backend, apiKey: opts.apiKey, frontendBaseUrl: opts.frontendBaseUrl };

  for (const tool of toolRegistry) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.inputSchema,
      },
      async (input) => {
        try {
          const result = await tool.handler(input as never, ctx);
          return {
            content: [{ type: 'text', text: JSON.stringify(result) }],
          };
        } catch (err) {
          return errorResult(err);
        }
      },
    );
  }

  return server;
}

function errorResult(err: unknown): { content: Array<{ type: 'text'; text: string }>; isError: true } {
  if (err instanceof BackendError) {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            error: 'backend_error',
            status: err.status,
            detail: err.detail ?? err.message,
          }),
        },
      ],
      isError: true,
    };
  }
  const message = err instanceof Error ? err.message : String(err);
  return {
    content: [{ type: 'text', text: JSON.stringify({ error: 'tool_error', detail: message }) }],
    isError: true,
  };
}
