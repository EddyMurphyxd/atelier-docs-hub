#!/usr/bin/env node
import { loadConfigFromEnv } from './config.js';
import { BackendClient } from './backend/client.js';
import { buildServer } from './server.js';
import { startStdioTransport } from './transports/stdio.js';
import { startHttpTransport } from './transports/http.js';

async function main(): Promise<void> {
  const config = loadConfigFromEnv();
  const backend = new BackendClient({ baseUrl: config.apiBaseUrl });

  if (config.transport === 'stdio') {
    if (!config.apiKey) {
      throw new Error('API_KEY env var is required for stdio transport');
    }
    const mcp = buildServer({ backend, apiKey: config.apiKey, frontendBaseUrl: config.frontendBaseUrl });
    const runner = await startStdioTransport(mcp);
    const shutdown = async () => {
      await runner.close();
      process.exit(0);
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
    return;
  }

  const runner = await startHttpTransport({
    backend,
    frontendBaseUrl: config.frontendBaseUrl,
    port: config.port,
    maxBodyBytes: config.maxBodyBytes,
    rateLimit: config.rateLimit,
  });
  // eslint-disable-next-line no-console
  console.log(`[mcp-server] listening on :${runner.address.port}`);
  const shutdown = async () => {
    await runner.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[mcp-server] fatal:', err);
  process.exit(1);
});
