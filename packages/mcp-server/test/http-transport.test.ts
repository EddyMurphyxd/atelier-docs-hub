import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { startHttpTransport, type HttpRunner } from '../src/transports/http.js';
import { BackendClient } from '../src/backend/client.js';

function jsonRes(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
}

function stubFetch(responses: Response[]) {
  const queue = [...responses];
  return vi.fn(async () => {
    const next = queue.shift();
    if (!next) throw new Error('No stubbed backend response left');
    return next;
  });
}

const jwt = () => ({
  token: 'jwt-test',
  expiresAt: new Date(Date.now() + 3600_000).toISOString(),
});

describe('HTTP transport', () => {
  let runner: HttpRunner | undefined;

  afterEach(async () => {
    if (runner) {
      await runner.close();
      runner = undefined;
    }
  });

  it('serves /health', async () => {
    const backend = new BackendClient({ baseUrl: 'http://backend', fetch: stubFetch([]) });
    runner = await startHttpTransport({
      backend,
      port: 0,
      maxBodyBytes: 1024,
      rateLimit: { capacity: 10, refillPerSecond: 1 },
    });
    const res = await fetch(`http://127.0.0.1:${runner.address.port}/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('rejects /mcp without X-API-Key', async () => {
    const backend = new BackendClient({ baseUrl: 'http://backend', fetch: stubFetch([]) });
    runner = await startHttpTransport({
      backend,
      port: 0,
      maxBodyBytes: 1024,
      rateLimit: { capacity: 10, refillPerSecond: 1 },
    });
    const res = await fetch(`http://127.0.0.1:${runner.address.port}/mcp`, { method: 'POST', body: '{}' });
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: 'missing_api_key' });
  });

  it('accepts API key embedded in URL path /mcp/<key>', async () => {
    const backend = new BackendClient({
      baseUrl: 'http://backend',
      fetch: stubFetch([
        jsonRes({ data: jwt() }),
        jsonRes({ data: { items: [], nextCursor: null } }),
      ]),
    });
    runner = await startHttpTransport({
      backend,
      port: 0,
      maxBodyBytes: 1_048_576,
      rateLimit: { capacity: 60, refillPerSecond: 1 },
    });

    const transport = new StreamableHTTPClientTransport(
      new URL(`http://127.0.0.1:${runner.address.port}/mcp/acp_testkey1234`),
    );
    const client = new Client({ name: 'path-key-test', version: '0.0.1' });
    await client.connect(transport);
    try {
      const res = await client.callTool({ name: 'list_content', arguments: {} });
      expect(res.isError).toBeFalsy();
    } finally {
      await client.close();
    }
  });

  it('enforces body size cap', async () => {
    const backend = new BackendClient({ baseUrl: 'http://backend', fetch: stubFetch([]) });
    runner = await startHttpTransport({
      backend,
      port: 0,
      maxBodyBytes: 16,
      rateLimit: { capacity: 10, refillPerSecond: 1 },
    });
    const res = await fetch(`http://127.0.0.1:${runner.address.port}/mcp`, {
      method: 'POST',
      headers: { 'X-API-Key': 'acp_test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ payload: 'x'.repeat(100) }),
    });
    expect(res.status).toBe(413);
  });

  it('rate-limits per API key', async () => {
    const backend = new BackendClient({ baseUrl: 'http://backend', fetch: stubFetch([]) });
    runner = await startHttpTransport({
      backend,
      port: 0,
      maxBodyBytes: 1024,
      rateLimit: { capacity: 1, refillPerSecond: 0.01 },
    });
    const url = `http://127.0.0.1:${runner.address.port}/mcp`;
    // First call burns the only token; body still invalid so we'll see some 4xx, but a second call
    // with the same key should be denied at the rate limiter (429) before anything else.
    await fetch(url, { method: 'POST', headers: { 'X-API-Key': 'k1' }, body: 'not-json' });
    const second = await fetch(url, { method: 'POST', headers: { 'X-API-Key': 'k1' }, body: 'not-json' });
    expect(second.status).toBe(429);
    // Different key has its own bucket.
    const other = await fetch(url, { method: 'POST', headers: { 'X-API-Key': 'k2' }, body: 'not-json' });
    expect(other.status).not.toBe(429);
  });

  it('handles an end-to-end tool call via the MCP client', async () => {
    const backend = new BackendClient({
      baseUrl: 'http://backend',
      fetch: stubFetch([
        jsonRes({ data: jwt() }),
        jsonRes({ data: { items: [{ id: 'c1', title: 'Hello' }], nextCursor: null } }),
      ]),
    });
    runner = await startHttpTransport({
      backend,
      port: 0,
      maxBodyBytes: 1_048_576,
      rateLimit: { capacity: 60, refillPerSecond: 1 },
    });

    const transport = new StreamableHTTPClientTransport(
      new URL(`http://127.0.0.1:${runner.address.port}/mcp`),
      { requestInit: { headers: { 'X-API-Key': 'acp_test' } } },
    );
    const client = new Client({ name: 'http-test', version: '0.0.1' });
    await client.connect(transport);
    try {
      const res = await client.callTool({ name: 'search_content', arguments: { q: 'hello' } });
      expect(res.isError).toBeFalsy();
      const text = (res.content as Array<{ text: string }>)[0]!.text;
      expect(JSON.parse(text)).toEqual({ items: [{ id: 'c1', title: 'Hello' }], nextCursor: null });
    } finally {
      await client.close();
    }
  });
});
