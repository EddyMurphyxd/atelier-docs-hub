import { describe, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { buildServer } from '../src/server.js';
import { BackendClient } from '../src/backend/client.js';

function jsonRes(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
}

function stubFetch(responses: Response[]) {
  const queue = [...responses];
  return vi.fn(async (_url: string, _init?: RequestInit) => {
    const next = queue.shift();
    if (!next) throw new Error('No stubbed response left');
    return next;
  });
}

async function buildPair(backend: BackendClient) {
  const mcp = buildServer({ backend, apiKey: 'acp_test', frontendBaseUrl: 'http://localhost:5173' });
  const [clientT, serverT] = InMemoryTransport.createLinkedPair();
  await mcp.connect(serverT);
  const client = new Client({ name: 'test', version: '0.0.1' });
  await client.connect(clientT);
  return { client, mcp };
}

const jwt = (ttlSec = 3600) => ({
  token: 'jwt-test',
  expiresAt: new Date(Date.now() + ttlSec * 1000).toISOString(),
});

describe('MCP server tool surface', () => {
  it('advertises all 7 tools in the expected order', async () => {
    const fetch = stubFetch([]);
    const backend = new BackendClient({ baseUrl: 'http://backend', fetch });
    const { client } = await buildPair(backend);

    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name)).toEqual([
      'search_content',
      'list_content',
      'get_content',
      'get_link',
      'publish_content',
      'update_metadata',
      'get_connection_config',
    ]);
  });

  it('get_connection_config returns claudeAi and claudeDesktop config without a backend call', async () => {
    const fetch = stubFetch([]);
    const backend = new BackendClient({ baseUrl: 'http://backend', fetch });
    const { client } = await buildPair(backend);

    const res = await client.callTool({ name: 'get_connection_config', arguments: {} });
    expect(res.isError).toBeFalsy();
    expect(fetch).not.toHaveBeenCalled();
    const payload = JSON.parse((res.content as Array<{ text: string }>)[0]!.text);
    expect(payload).toHaveProperty('claudeAi.personalUrlTemplate');
    expect(payload.claudeAi.personalUrlTemplate).toContain('/mcp/');
    expect(payload).toHaveProperty('claudeDesktop.configTemplate.mcpServers');
  });

  it('search_content exchanges key and calls backend search', async () => {
    const fetch = stubFetch([
      jsonRes({ data: jwt() }),
      jsonRes({ data: { items: [{ id: 'c1', title: 'Hello' }], nextCursor: null } }),
    ]);
    const backend = new BackendClient({ baseUrl: 'http://backend', fetch });
    const { client } = await buildPair(backend);

    const res = await client.callTool({ name: 'search_content', arguments: { q: 'hello' } });
    expect(res.isError).toBeFalsy();
    const text = (res.content as Array<{ text: string }>)[0]!.text;
    expect(JSON.parse(text)).toEqual({ items: [{ id: 'c1', title: 'Hello' }], nextCursor: null });
  });

  it('get_content forwards path param', async () => {
    const fetch = stubFetch([
      jsonRes({ data: jwt() }),
      jsonRes({ data: { id: 'abc', title: 'X' } }),
    ]);
    const backend = new BackendClient({ baseUrl: 'http://backend', fetch });
    const { client } = await buildPair(backend);

    await client.callTool({ name: 'get_content', arguments: { id: 'c8f1a3a4-aaaa-bbbb-cccc-111122223333' } });
    expect(fetch.mock.calls[1]![0]).toBe('http://backend/api/v1/content/c8f1a3a4-aaaa-bbbb-cccc-111122223333');
  });

  it('surfaces BackendError as isError result with status + detail', async () => {
    const fetch = stubFetch([
      jsonRes({ data: jwt() }),
      jsonRes({ detail: 'forbidden' }, { status: 403 }),
    ]);
    const backend = new BackendClient({ baseUrl: 'http://backend', fetch });
    const { client } = await buildPair(backend);

    const res = await client.callTool({ name: 'publish_content', arguments: { id: 'c8f1a3a4-aaaa-bbbb-cccc-111122223333' } });
    expect(res.isError).toBe(true);
    const payload = JSON.parse((res.content as Array<{ text: string }>)[0]!.text);
    expect(payload).toMatchObject({ error: 'backend_error', status: 403, detail: 'forbidden' });
  });

  it('rejects invalid arguments via input schema (never reaches the backend)', async () => {
    const fetch = stubFetch([]);
    const backend = new BackendClient({ baseUrl: 'http://backend', fetch });
    const { client } = await buildPair(backend);

    const res = await client.callTool({ name: 'get_content', arguments: { id: 'not-a-uuid' } });
    expect(res.isError).toBe(true);
    const text = (res.content as Array<{ text: string }>)[0]!.text;
    expect(text).toMatch(/Invalid uuid|Input validation error/i);
    expect(fetch).not.toHaveBeenCalled();
  });
});
