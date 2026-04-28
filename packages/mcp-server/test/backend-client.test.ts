import { describe, expect, it, vi } from 'vitest';
import { BackendClient, BackendError } from '../src/backend/client.js';

function json(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
}

describe('BackendClient', () => {
  it('exchanges API key for JWT then reuses cached token', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ data: { token: 'jwt-1', expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString() } }))
      .mockResolvedValueOnce(json({ data: { id: 'c1' } }))
      .mockResolvedValueOnce(json({ data: { id: 'c2' } }));
    const client = new BackendClient({ baseUrl: 'http://backend', fetch: fetchMock });

    await client.getContent('acp_k', 'c1');
    await client.getContent('acp_k', 'c2');

    expect(fetchMock).toHaveBeenCalledTimes(3); // one exchange + two content calls
    const exchangeCall = fetchMock.mock.calls[0]!;
    expect(exchangeCall[0]).toBe('http://backend/api/v1/auth/api-key/exchange');
  });

  it('retries once on 401 after invalidating the cached JWT', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ data: { token: 'jwt-old', expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString() } }))
      .mockResolvedValueOnce(json({ detail: 'expired' }, { status: 401 }))
      .mockResolvedValueOnce(json({ data: { token: 'jwt-new', expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString() } }))
      .mockResolvedValueOnce(json({ data: { id: 'c1' } }));
    const client = new BackendClient({ baseUrl: 'http://backend', fetch: fetchMock });

    const result = await client.getContent('acp_k', 'c1');
    expect(result).toEqual({ id: 'c1' });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('surfaces BackendError with status and detail on non-ok', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ data: { token: 'jwt', expiresAt: new Date(Date.now() + 60_000).toISOString() } }))
      .mockResolvedValueOnce(json({ detail: 'not found' }, { status: 404 }));
    const client = new BackendClient({ baseUrl: 'http://backend', fetch: fetchMock });

    await expect(client.getContent('acp_k', 'missing')).rejects.toMatchObject({
      name: 'BackendError',
      status: 404,
      detail: 'not found',
    } satisfies Partial<BackendError>);
  });

  it('propagates exchange failure as BackendError', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(json({ detail: 'revoked' }, { status: 401 }));
    const client = new BackendClient({ baseUrl: 'http://backend', fetch: fetchMock });
    await expect(client.getContent('acp_bad', 'x')).rejects.toBeInstanceOf(BackendError);
  });

  it('encodes search query params', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ data: { token: 'jwt', expiresAt: new Date(Date.now() + 60_000).toISOString() } }))
      .mockResolvedValueOnce(json({ data: { items: [], nextCursor: null } }));
    const client = new BackendClient({ baseUrl: 'http://backend', fetch: fetchMock });

    await client.search('acp_k', { q: 'rocket', limit: 5, kind: 'IMAGE' });
    const url = fetchMock.mock.calls[1]![0] as string;
    expect(url).toContain('/api/v1/content/search?');
    expect(url).toContain('q=rocket');
    expect(url).toContain('limit=5');
    expect(url).toContain('kind=IMAGE');
  });
});
