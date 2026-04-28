export type McpTransport = 'http' | 'stdio';

export interface McpConfig {
  transport: McpTransport;
  port: number;
  apiBaseUrl: string;
  frontendBaseUrl: string;
  apiKey: string | undefined;
  maxBodyBytes: number;
  rateLimit: {
    capacity: number;
    refillPerSecond: number;
  };
}

export function loadConfigFromEnv(env: NodeJS.ProcessEnv = process.env): McpConfig {
  const transport = (env.MCP_TRANSPORT ?? (env.NODE_ENV === 'production' ? 'http' : 'stdio')) as McpTransport;
  if (transport !== 'http' && transport !== 'stdio') {
    throw new Error(`Invalid MCP_TRANSPORT: ${transport} (expected 'http' or 'stdio')`);
  }
  const port = Number(env.MCP_PORT ?? 3001);
  if (!Number.isFinite(port) || port <= 0 || port > 65535) {
    throw new Error(`Invalid MCP_PORT: ${env.MCP_PORT}`);
  }
  const apiBaseUrl = env.API_BASE_URL ?? 'http://localhost:3000';
  const frontendBaseUrl = env.FRONTEND_BASE_URL ?? 'http://localhost:5173';
  return {
    transport,
    port,
    apiBaseUrl,
    frontendBaseUrl,
    apiKey: env.API_KEY,
    maxBodyBytes: Number(env.MCP_MAX_BODY_BYTES ?? 1_048_576),
    rateLimit: {
      capacity: Number(env.MCP_RATE_LIMIT_CAPACITY ?? 60),
      refillPerSecond: Number(env.MCP_RATE_LIMIT_REFILL_PER_SECOND ?? 1),
    },
  };
}
