/**
 * Production smoke tests — no DB/S3 required.
 * Uses seeded credentials against the live ALB.
 *
 * Run:
 *   API_BASE_URL=http://... MCP_BASE_URL=http://.../mcp pnpm test
 */
import { describe, it, expect, beforeAll } from 'vitest';

const API = process.env.API_BASE_URL ?? 'http://localhost:3000/api/v1';
const MCP = process.env.MCP_BASE_URL ?? 'http://localhost:3001/mcp';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface LoginResponse {
  token: string;
  user: { id: string; email: string; role: string };
}

async function login(email: string, password: string): Promise<LoginResponse> {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(`login ${res.status}: ${await res.text()}`);
  return res.json() as Promise<LoginResponse>;
}

async function get<T>(path: string, token: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`GET ${path} → ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

// ---------------------------------------------------------------------------
// Tokens shared across tests
// ---------------------------------------------------------------------------

let adminToken: string;
let creatorToken: string;
let reviewerToken: string;

beforeAll(async () => {
  const [adm, cre, rev] = await Promise.all([
    login('admin@local.test', 'dev-admin'),
    login('creator@local.test', 'dev-creator'),
    login('reviewer@local.test', 'dev-reviewer'),
  ]);
  adminToken = adm.token;
  creatorToken = cre.token;
  reviewerToken = rev.token;
});

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

describe('Auth', () => {
  it('admin logs in and gets ADMIN role', async () => {
    const res = await login('admin@local.test', 'dev-admin');
    expect(res.token).toBeTruthy();
    expect(res.user.role).toBe('ADMIN');
    expect(res.user.email).toBe('admin@local.test');
  });

  it('creator logs in and gets CREATOR role', async () => {
    const res = await login('creator@local.test', 'dev-creator');
    expect(res.user.role).toBe('CREATOR');
  });

  it('reviewer logs in and gets REVIEWER role', async () => {
    const res = await login('reviewer@local.test', 'dev-reviewer');
    expect(res.user.role).toBe('REVIEWER');
  });

  it('rejects wrong password with 401', async () => {
    const res = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'admin@local.test', password: 'wrong' }),
    });
    expect(res.status).toBe(401);
  });

  it('rejects unauthenticated browse with 401', async () => {
    const res = await fetch(`${API}/content`);
    expect(res.status).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// Browse
// ---------------------------------------------------------------------------

describe('Browse (GET /content)', () => {
  it('admin sees content list', async () => {
    const body = await get<{ data: { items: unknown[] } }>('/content', adminToken);
    expect(Array.isArray(body.data.items)).toBe(true);
  });

  it('creator sees content list', async () => {
    const body = await get<{ data: { items: unknown[] } }>('/content', creatorToken);
    expect(Array.isArray(body.data.items)).toBe(true);
  });

  it('reviewer sees content list', async () => {
    const body = await get<{ data: { items: unknown[] } }>('/content', reviewerToken);
    expect(Array.isArray(body.data.items)).toBe(true);
  });

  it('rejects limit=999 with 400', async () => {
    const res = await fetch(`${API}/content?limit=999`, {
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(res.status).toBe(400);
  });

  it('accepts kind filter without error', async () => {
    const res = await fetch(`${API}/content?kind=TEXT`, {
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(res.status).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

describe('Search (GET /content/search)', () => {
  it('returns results for a non-empty query', async () => {
    const res = await fetch(`${API}/content/search?q=content`, {
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { items: unknown[] } };
    expect(Array.isArray(body.data.items)).toBe(true);
  });

  it('returns 400 for empty q', async () => {
    const res = await fetch(`${API}/content/search?q=`, {
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(res.status).toBe(400);
  });

  it('returns 400 for q over 200 chars', async () => {
    const longQ = 'a'.repeat(201);
    const res = await fetch(`${API}/content/search?q=${encodeURIComponent(longQ)}`, {
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(res.status).toBe(400);
  });

  it('reviewer search is access-filtered (no error)', async () => {
    const res = await fetch(`${API}/content/search?q=content`, {
      headers: { authorization: `Bearer ${reviewerToken}` },
    });
    expect(res.status).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// MCP server
// ---------------------------------------------------------------------------

describe('MCP server (HTTP transport)', () => {
  it('responds to tools/list', async () => {
    const res = await fetch(MCP, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    // MCP server requires auth — 401 or a valid tools list both prove the server is up
    expect([200, 401]).toContain(res.status);
  });

  it('rejects missing API key with 401', async () => {
    const res = await fetch(MCP, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
    });
    // 401 expected without X-API-Key
    expect(res.status).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// UI reachability
// ---------------------------------------------------------------------------

describe('UI', () => {
  it('serves HTML on /', async () => {
    // Derive UI base from API base (strip /api/v1)
    const uiBase = API.replace(/\/api\/v1$/, '');
    const res = await fetch(uiBase);
    expect(res.status).toBe(200);
    const ct = res.headers.get('content-type') ?? '';
    expect(ct).toMatch(/html/);
  });
});
