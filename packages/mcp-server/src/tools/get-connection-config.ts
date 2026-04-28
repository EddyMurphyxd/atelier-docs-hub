import type { ToolDefinition } from './types.js';

const shape = {};

export const getConnectionConfigTool: ToolDefinition<typeof shape> = {
  name: 'get_connection_config',
  title: 'Get MCP connection config',
  description:
    'Returns instructions and config snippets for connecting an MCP client (claude.ai or Claude Desktop) to this server. Call this when a user asks how to connect, set up, or configure the MCP server.',
  inputSchema: shape,
  async handler(_input, ctx) {
    const mcpUrl = `${ctx.frontendBaseUrl.replace(/\/$/, '')}/mcp`;

    return {
      claudeAi: {
        description: 'For claude.ai (web) — paste your personal URL into Customize → Connectors → + → Add custom connector',
        personalUrlTemplate: `${mcpUrl}/<YOUR_API_KEY>`,
        steps: [
          'Go to the Atelier web app and navigate to Settings → API Keys',
          'Click "Generate key", give it a name, and copy the personal MCP URL shown',
          'In claude.ai, open Customize → Connectors → + → Add custom connector',
          'Paste your personal MCP URL and click Add',
        ],
      },
      claudeDesktop: {
        description: 'For Claude Desktop — add the following to your claude_desktop_config.json (advanced)',
        configTemplate: {
          mcpServers: {
            'ai-content': {
              command: 'npx',
              args: ['-y', '@ai-content/mcp-server'],
              env: {
                API_KEY: '<YOUR_API_KEY>',
                API_BASE_URL: ctx.frontendBaseUrl,
                MCP_TRANSPORT: 'stdio',
              },
            },
          },
        },
      },
    };
  },
};
