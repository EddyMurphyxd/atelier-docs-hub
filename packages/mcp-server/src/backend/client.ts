import { createHash } from 'node:crypto';
import type { AnalysisResult, ContentSummary, ConversationalSearchResult, ExchangeResponse, SearchResult } from './types.js';

export interface Fetcher {
  (input: string, init?: RequestInit): Promise<Response>;
}

export interface BackendClientOptions {
  baseUrl: string;
  fetch?: Fetcher;
  now?: () => Date;
  jwtSkewSeconds?: number;
}

export class BackendError extends Error {
  readonly status: number;
  readonly detail: string | undefined;
  constructor(status: number, message: string, detail?: string) {
    super(message);
    this.name = 'BackendError';
    this.status = status;
    this.detail = detail;
  }
}

interface CachedJwt {
  token: string;
  expiresAt: Date;
}

export class BackendClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: Fetcher;
  private readonly now: () => Date;
  private readonly skewSec: number;
  private readonly jwtCache = new Map<string, CachedJwt>();

  constructor(opts: BackendClientOptions) {
    this.baseUrl = opts.baseUrl.replace(/\/+$/, '');
    this.fetchImpl = opts.fetch ?? ((input, init) => fetch(input, init));
    this.now = opts.now ?? (() => new Date());
    this.skewSec = opts.jwtSkewSeconds ?? 60;
  }

  async getToken(apiKey: string): Promise<string> {
    const cacheKey = hashKey(apiKey);
    const cached = this.jwtCache.get(cacheKey);
    if (cached && cached.expiresAt.getTime() - this.now().getTime() > this.skewSec * 1000) {
      return cached.token;
    }
    const exchange = await this.exchange(apiKey);
    this.jwtCache.set(cacheKey, {
      token: exchange.token,
      expiresAt: new Date(exchange.expiresAt),
    });
    return exchange.token;
  }

  invalidateToken(apiKey: string): void {
    this.jwtCache.delete(hashKey(apiKey));
  }

  private async exchange(apiKey: string): Promise<ExchangeResponse> {
    const res = await this.fetchImpl(`${this.baseUrl}/api/v1/auth/api-key/exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: apiKey }),
    });
    if (!res.ok) {
      throw await toBackendError(res, 'API key exchange failed');
    }
    const body = (await res.json()) as { data: ExchangeResponse };
    return body.data;
  }

  async call<T>(apiKey: string, method: string, path: string, init?: {
    query?: Record<string, string | number | undefined>;
    body?: unknown;
  }): Promise<T> {
    let token = await this.getToken(apiKey);
    let res = await this.request(token, method, path, init);
    if (res.status === 401) {
      this.invalidateToken(apiKey);
      token = await this.getToken(apiKey);
      res = await this.request(token, method, path, init);
    }
    if (!res.ok) {
      throw await toBackendError(res, `${method} ${path} failed`);
    }
    if (res.status === 204) return undefined as T;
    const body = (await res.json()) as { data?: T };
    return (body.data ?? body) as T;
  }

  private request(token: string, method: string, path: string, init?: {
    query?: Record<string, string | number | undefined>;
    body?: unknown;
  }): Promise<Response> {
    const url = new URL(`${this.baseUrl}${path}`);
    if (init?.query) {
      for (const [k, v] of Object.entries(init.query)) {
        if (v !== undefined) url.searchParams.set(k, String(v));
      }
    }
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    let body: string | undefined;
    if (init?.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(init.body);
    }
    return this.fetchImpl(url.toString(), { method, headers, body });
  }

  // Typed convenience wrappers used by tool handlers.
  publishContent(apiKey: string, id: string): Promise<ContentSummary> {
    return this.call<ContentSummary>(apiKey, 'POST', `/api/v1/content/${id}/publish`);
  }
  getContent(apiKey: string, id: string): Promise<ContentSummary> {
    return this.call<ContentSummary>(apiKey, 'GET', `/api/v1/content/${id}`);
  }
  updateMetadata(apiKey: string, id: string, patch: { title?: string; description?: string; tags?: string[] }): Promise<ContentSummary> {
    return this.call<ContentSummary>(apiKey, 'PATCH', `/api/v1/content/${id}`, { body: patch });
  }
  browse(apiKey: string, params: { cursor?: string; limit?: number; tag?: string; kind?: string }): Promise<SearchResult> {
    return this.call<SearchResult>(apiKey, 'GET', '/api/v1/content', { query: params });
  }
  search(apiKey: string, params: { q: string; cursor?: string; limit?: number; tag?: string; kind?: string }): Promise<SearchResult> {
    return this.call<SearchResult>(apiKey, 'GET', '/api/v1/content/search', { query: params });
  }
  conversationalSearch(apiKey: string, params: { query: string; sessionContext?: unknown[]; cursor?: string; limit?: number }): Promise<ConversationalSearchResult> {
    return this.call<ConversationalSearchResult>(apiKey, 'POST', '/api/v1/search/conversational', { body: params });
  }

  getAnalysis(apiKey: string, id: string): Promise<AnalysisResult> {
    return this.call<AnalysisResult>(apiKey, 'GET', `/api/v1/content/${id}/analysis`);
  }

}

function hashKey(apiKey: string): string {
  return createHash('sha256').update(apiKey).digest('hex');
}

async function toBackendError(res: Response, fallback: string): Promise<BackendError> {
  let detail: string | undefined;
  try {
    const body = await res.json();
    if (body && typeof body === 'object' && 'detail' in body) {
      detail = String((body as { detail: unknown }).detail);
    }
  } catch {
    // ignore — body may not be JSON
  }
  return new BackendError(res.status, detail ?? fallback, detail);
}
