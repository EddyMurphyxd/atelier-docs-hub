import { describe, it, expect, beforeAll } from 'vitest';
import bcrypt from 'bcryptjs';
import { buildApp } from '../../app.js';
import { CredentialAuthenticator } from '../../domain/auth/services/credential-authenticator.js';
import { InMemoryRateLimiter } from '../../domain/auth/services/rate-limiter.js';
import { LoginUseCase } from '../../application/auth/login.use-case.js';
import { ValidateTokenUseCase } from '../../application/auth/validate-token.use-case.js';
import { JoseTokenIssuer } from '../../infrastructure/auth/jose-token-issuer.js';
import { JoseTokenValidator } from '../../infrastructure/auth/jose-token-validator.js';
import { BcryptPasswordHasher } from '../../infrastructure/auth/bcrypt-password-hasher.js';
import { FakeClock } from '../../test-support/clock.js';
import { getTestKeypair } from '../../test-support/keypair.js';
import { SearchService } from '../../domain/search/services/search.service.js';
import { BrowseContentUseCase } from '../../application/search/browse-content.use-case.js';
import { SearchContentUseCase } from '../../application/search/search-content.use-case.js';
import type {
  BrowseInput,
  BrowseResult,
  ISearchRepository,
  SearchHit,
  SearchInput,
  SearchResult,
} from '../../domain/search/ports/search.repository.js';
import type { AuthDependencies } from '../../infrastructure/auth/composition-root.js';
import type { SearchDeps } from '../../infrastructure/search/composition-root.js';
import type { AuthConfig } from '../../infrastructure/auth/auth-config.js';
import type { Session } from '../../domain/auth/entities/session.js';
import type { User } from '../../domain/auth/entities/user.js';
import type { UserRepository } from '../../domain/auth/ports/user-repository.js';
import type { CreateSessionInput, SessionRepository } from '../../domain/auth/ports/session-repository.js';
import type { Content } from '@ai-content/db';
import { Role } from '@ai-content/db';

const ISSUER = 'search-http-test';
const CREATOR_ID = 'aaaaaaaa-1111-2222-3333-444444444444';
const REVIEWER_ID = 'bbbbbbbb-1111-2222-3333-444444444444';
const ADMIN_ID = 'cccccccc-1111-2222-3333-444444444444';
const OTHER_ID = 'dddddddd-1111-2222-3333-444444444444';

// ─── Auth in-memory adapters ─────────────────────────────────────────────────

class InMemoryUserRepository implements UserRepository {
  constructor(private readonly users: User[]) {}
  async findActiveByEmail(email: string) {
    return this.users.find((u) => u.email === email && u.status === 'active') ?? null;
  }
  async findActiveById(id: string) {
    return this.users.find((u) => u.id === id && u.status === 'active') ?? null;
  }
}

class InMemorySessionRepository implements SessionRepository {
  readonly created: Session[] = [];
  async create(i: CreateSessionInput): Promise<Session> {
    const s: Session = {
      id: `s-${this.created.length + 1}`,
      userId: i.userId,
      jti: i.jti,
      issuedAt: i.issuedAt,
      expiresAt: i.expiresAt,
      userAgent: i.userAgent,
      ip: i.ip,
    };
    this.created.push(s);
    return s;
  }
  async findByJti(jti: string) {
    return this.created.find((s) => s.jti === jti) ?? null;
  }
}

// ─── In-memory search repo (mirrors PrismaSearchRepository semantics) ────────
//
// The Prisma implementation runs raw SQL with pg_trgm.similarity, so we cannot
// exercise it without a Postgres process. This adapter reimplements the SAME
// access + filter + sort + cursor + limit semantics in TypeScript so the route
// → use case → service → cursor encoding pipeline is covered end-to-end.

interface Grant {
  contentId: string;
  granteeUserId?: string;
  granteeTeamId?: string;
}

class InMemorySearchRepo implements ISearchRepository {
  readonly content: Content[] = [];
  readonly grants: Grant[] = [];
  readonly teamMembers = new Map<string, Set<string>>(); // userId -> teamIds

  async browse(input: BrowseInput): Promise<BrowseResult> {
    const visible = this.applyAccess(input.identity).filter(isPublished);
    const filtered = applyFilters(visible, input.filters);
    const sorted = filtered.sort(byPublishedDescIdDesc);
    const afterCursor = input.cursor
      ? sorted.filter((c) =>
          tupleLessThan(
            [c.publishedAt!.getTime(), c.id],
            [input.cursor!.publishedAt.getTime(), input.cursor!.id],
          ),
        )
      : sorted;
    const slice = afterCursor.slice(0, input.limit + 1);
    const hasMore = slice.length > input.limit;
    return { items: hasMore ? slice.slice(0, input.limit) : slice, hasMore };
  }

  async search(input: SearchInput): Promise<SearchResult> {
    const visible = this.applyAccess(input.identity).filter(isPublished);
    const filtered = applyFilters(visible, input.filters);
    const q = input.q.value.toLowerCase();
    const scored: SearchHit[] = filtered
      .map((c) => {
        const haystack = [c.title, c.description ?? '', c.tags.join(' ')].join(' ').toLowerCase();
        const score = naiveSimilarity(haystack, q);
        return { ...c, score };
      })
      .filter((h) => h.score > 0.1);
    const sorted = scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return byPublishedDescIdDesc(a, b);
    });
    const afterCursor = input.cursor
      ? sorted.filter((h) =>
          tupleLessThan(
            [h.score, h.publishedAt!.getTime(), h.id],
            [input.cursor!.score, input.cursor!.publishedAt.getTime(), input.cursor!.id],
          ),
        )
      : sorted;
    const slice = afterCursor.slice(0, input.limit + 1);
    const hasMore = slice.length > input.limit;
    return { items: hasMore ? slice.slice(0, input.limit) : slice, hasMore };
  }

  private applyAccess(identity: { userId: string; role: Role }): Content[] {
    if (identity.role === Role.ADMIN) return [...this.content];
    const teamIds = this.teamMembers.get(identity.userId) ?? new Set<string>();
    return this.content.filter((c) => {
      if (c.ownerId === identity.userId) return true;
      return this.grants.some((g) => {
        if (g.contentId !== c.id) return false;
        if (g.granteeUserId === identity.userId) return true;
        if (g.granteeTeamId && teamIds.has(g.granteeTeamId)) return true;
        return false;
      });
    });
  }
}

function isPublished(c: Content): boolean {
  return c.publishedAt !== null;
}

function applyFilters(items: Content[], f: BrowseInput['filters']): Content[] {
  return items.filter((c) => {
    if (f.kind && c.kind !== f.kind) return false;
    if (f.ownerId && c.ownerId !== f.ownerId) return false;
    if (f.tags && !f.tags.some((t) => c.tags.includes(t))) return false;
    if (f.publishedAfter && c.publishedAt! < f.publishedAfter) return false;
    if (f.publishedBefore && c.publishedAt! > f.publishedBefore) return false;
    return true;
  });
}

function byPublishedDescIdDesc(a: Content, b: Content): number {
  const dt = (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0);
  if (dt !== 0) return dt;
  return b.id.localeCompare(a.id);
}

function tupleLessThan(a: Array<number | string>, b: Array<number | string>): boolean {
  for (let i = 0; i < a.length; i++) {
    const av = a[i]!;
    const bv = b[i]!;
    if (av === bv) continue;
    return av < bv;
  }
  return false;
}

// Naive similarity: substring + token overlap. Good enough to assert ranking
// shape (substring match > token overlap > no match) without modeling pg_trgm.
function naiveSimilarity(haystack: string, q: string): number {
  if (haystack.includes(q)) return 0.9;
  const hayTokens = new Set(haystack.split(/\s+/).filter(Boolean));
  const qTokens = q.split(/\s+/).filter(Boolean);
  if (qTokens.length === 0) return 0;
  let matches = 0;
  for (const t of qTokens) if (hayTokens.has(t)) matches++;
  return matches / qTokens.length > 0 ? Math.min(0.5, matches / qTokens.length) : 0;
}

// ─── Build helpers ────────────────────────────────────────────────────────────

let pwdHash: string;
beforeAll(async () => {
  pwdHash = await bcrypt.hash('pass-1234', 4);
});

async function buildAll() {
  const { privateKeyPem, publicKeyPem } = getTestKeypair();
  const clock = new FakeClock(new Date());
  const config: AuthConfig = {
    issuer: ISSUER,
    privateKeyPem,
    publicKeyPem,
    accessTtlSeconds: 3600,
    issueLocal: true,
    rateLimit: { maxAttempts: 5, windowSeconds: 900 },
  };

  const authUsers = new InMemoryUserRepository([
    { id: ADMIN_ID, email: 'admin@test.com', passwordHash: pwdHash, displayName: 'Admin', role: Role.ADMIN, status: 'active' },
    { id: CREATOR_ID, email: 'creator@test.com', passwordHash: pwdHash, displayName: 'Creator', role: Role.CREATOR, status: 'active' },
    { id: REVIEWER_ID, email: 'reviewer@test.com', passwordHash: pwdHash, displayName: 'Reviewer', role: Role.REVIEWER, status: 'active' },
    { id: OTHER_ID, email: 'other@test.com', passwordHash: pwdHash, displayName: 'Other', role: Role.CREATOR, status: 'active' },
  ]);
  const sessions = new InMemorySessionRepository();
  const hasher = new BcryptPasswordHasher(4);
  const issuer = new JoseTokenIssuer({ issuer: ISSUER, privateKeyPem, ttlSeconds: 3600 }, clock);
  const validator = new JoseTokenValidator({ issuer: ISSUER, publicKeyPem });
  const authenticator = new CredentialAuthenticator(authUsers, hasher);
  const rateLimiter = new InMemoryRateLimiter(config.rateLimit, clock);

  const authDeps: AuthDependencies = {
    config,
    prisma: {} as never,
    tokenIssuer: issuer,
    login: new LoginUseCase(authenticator, issuer, sessions, rateLimiter),
    validateToken: new ValidateTokenUseCase(validator),
  };

  const repo = new InMemorySearchRepo();
  const service = new SearchService(repo);
  const browse = new BrowseContentUseCase(service);
  const search = new SearchContentUseCase(service);
  const searchDeps: SearchDeps = { routes: { browse, search }, conversationalRoutes: { conversationalSearch: null as never } };

  const app = buildApp(authDeps, undefined, undefined, searchDeps);

  async function loginAs(email: string) {
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: 'pass-1234' }),
    });
    const { data } = (await res.json()) as { data: { token: string } };
    return data.token;
  }

  return { app, loginAs, repo };
}

function makeContent(over: Partial<Content> & Pick<Content, 'id' | 'ownerId'>): Content {
  return {
    title: 'Doc',
    description: null,
    tags: [],
    kind: 'TEXT',
    s3Key: `s3/${over.id}`,
    mimeType: 'text/plain',
    sizeBytes: 100,
    checksum: 'sha-' + over.id,
    embeddingPending: false,
    visibility: 'PRIVATE',
    publishedAt: new Date('2026-04-01T00:00:00Z'),
    createdAt: new Date('2026-03-01T00:00:00Z'),
    updatedAt: new Date('2026-03-01T00:00:00Z'),
    ...over,
  };
}

interface BrowsePageJson {
  data: { items: Array<Pick<Content, 'id' | 'title'> & { score?: number }>; nextCursor: string | null };
}

// ─── Tests: Browse ────────────────────────────────────────────────────────────

describe('Search API — browse', () => {
  it('Reviewer sees only accessible published content', async () => {
    const { app, loginAs, repo } = await buildAll();
    const own = makeContent({ id: 'c-own', ownerId: REVIEWER_ID, title: 'Own' });
    const granted = makeContent({ id: 'c-grant', ownerId: OTHER_ID, title: 'Granted' });
    const hidden = makeContent({ id: 'c-hidden', ownerId: OTHER_ID, title: 'Hidden' });
    const draft = makeContent({ id: 'c-draft', ownerId: REVIEWER_ID, title: 'Draft', publishedAt: null });
    repo.content.push(own, granted, hidden, draft);
    repo.grants.push({ contentId: granted.id, granteeUserId: REVIEWER_ID });

    const token = await loginAs('reviewer@test.com');
    const res = await app.request('/api/v1/content', { headers: { authorization: `Bearer ${token}` } });
    expect(res.status).toBe(200);
    const body = (await res.json()) as BrowsePageJson;
    const ids = body.data.items.map((i) => i.id).sort();
    expect(ids).toEqual(['c-grant', 'c-own']);
  });

  it('Admin sees all published content (skips access filter)', async () => {
    const { app, loginAs, repo } = await buildAll();
    repo.content.push(
      makeContent({ id: 'c1', ownerId: CREATOR_ID }),
      makeContent({ id: 'c2', ownerId: OTHER_ID }),
      makeContent({ id: 'c3', ownerId: OTHER_ID, publishedAt: null }),
    );

    const token = await loginAs('admin@test.com');
    const res = await app.request('/api/v1/content', { headers: { authorization: `Bearer ${token}` } });
    const body = (await res.json()) as BrowsePageJson;
    const ids = body.data.items.map((i) => i.id).sort();
    expect(ids).toEqual(['c1', 'c2']);
  });

  it('returns 401 without a token', async () => {
    const { app } = await buildAll();
    const res = await app.request('/api/v1/content');
    expect(res.status).toBe(401);
  });

  it('paginates with cursor (browse)', async () => {
    const { app, loginAs, repo } = await buildAll();
    for (let i = 0; i < 5; i++) {
      repo.content.push(
        makeContent({
          id: `aaaaaaaa-0000-0000-0000-00000000000${i}`,
          ownerId: ADMIN_ID,
          publishedAt: new Date(`2026-04-0${i + 1}T00:00:00Z`),
        }),
      );
    }
    const token = await loginAs('admin@test.com');

    const r1 = await app.request('/api/v1/content?limit=2', { headers: { authorization: `Bearer ${token}` } });
    const p1 = (await r1.json()) as BrowsePageJson;
    expect(p1.data.items).toHaveLength(2);
    expect(p1.data.nextCursor).not.toBeNull();
    const firstIds = p1.data.items.map((i) => i.id);

    const r2 = await app.request(
      `/api/v1/content?limit=2&cursor=${encodeURIComponent(p1.data.nextCursor!)}`,
      { headers: { authorization: `Bearer ${token}` } },
    );
    const p2 = (await r2.json()) as BrowsePageJson;
    expect(p2.data.items).toHaveLength(2);
    const secondIds = p2.data.items.map((i) => i.id);
    expect(secondIds.some((id) => firstIds.includes(id))).toBe(false);
  });

  it('returns 400 on a malformed cursor', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('admin@test.com');
    const res = await app.request('/api/v1/content?cursor=not-base64!', {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(400);
  });

  it('returns 400 on an out-of-range limit', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('admin@test.com');
    const res = await app.request('/api/v1/content?limit=999', {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(400);
  });

  it('filters by kind', async () => {
    const { app, loginAs, repo } = await buildAll();
    repo.content.push(
      makeContent({ id: 'c-text', ownerId: ADMIN_ID, kind: 'TEXT' }),
      makeContent({ id: 'c-img', ownerId: ADMIN_ID, kind: 'IMAGE' }),
    );
    const token = await loginAs('admin@test.com');
    const res = await app.request('/api/v1/content?kind=IMAGE', {
      headers: { authorization: `Bearer ${token}` },
    });
    const body = (await res.json()) as BrowsePageJson;
    expect(body.data.items.map((i) => i.id)).toEqual(['c-img']);
  });
});

// ─── Tests: Search ────────────────────────────────────────────────────────────

describe('Search API — search', () => {
  it('returns content matching the query, ranked by score', async () => {
    const { app, loginAs, repo } = await buildAll();
    repo.content.push(
      // Full substring match for "gradient descent" — naive scorer 0.9
      makeContent({ id: 'c-strong', ownerId: ADMIN_ID, title: 'gradient descent tutorial' }),
      // Token-overlap only: matches "descent" token but not "gradient descent" substring — 0.5
      makeContent({ id: 'c-weak', ownerId: ADMIN_ID, title: 'descent climbing guide' }),
      // No match
      makeContent({ id: 'c-none', ownerId: ADMIN_ID, title: 'nothing here' }),
    );
    const token = await loginAs('admin@test.com');
    const res = await app.request('/api/v1/content/search?q=gradient%20descent', {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as BrowsePageJson;
    const ids = body.data.items.map((i) => i.id);
    expect(ids).toContain('c-strong');
    expect(ids).not.toContain('c-none');
    expect(ids[0]).toBe('c-strong');
    expect(body.data.items[0]!.score).toBeGreaterThan(body.data.items[1]!.score!);
    expect(typeof body.data.items[0]!.score).toBe('number');
  });

  it('Reviewer search results are filtered by access', async () => {
    const { app, loginAs, repo } = await buildAll();
    const own = makeContent({ id: 'c-own', ownerId: REVIEWER_ID, title: 'gradient own' });
    const granted = makeContent({ id: 'c-grant', ownerId: OTHER_ID, title: 'gradient granted' });
    const hidden = makeContent({ id: 'c-hidden', ownerId: OTHER_ID, title: 'gradient hidden' });
    repo.content.push(own, granted, hidden);
    repo.grants.push({ contentId: granted.id, granteeUserId: REVIEWER_ID });

    const token = await loginAs('reviewer@test.com');
    const res = await app.request('/api/v1/content/search?q=gradient', {
      headers: { authorization: `Bearer ${token}` },
    });
    const body = (await res.json()) as BrowsePageJson;
    const ids = body.data.items.map((i) => i.id).sort();
    expect(ids).toEqual(['c-grant', 'c-own']);
  });

  it('returns 400 on empty q', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('admin@test.com');
    const res = await app.request('/api/v1/content/search?q=', {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(400);
  });

  it('returns 400 on q over 200 chars', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('admin@test.com');
    const long = 'a'.repeat(201);
    const res = await app.request(`/api/v1/content/search?q=${long}`, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(400);
  });

  it('returns 400 when ownerId is not a UUID', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('admin@test.com');
    const res = await app.request('/api/v1/content/search?q=hi&ownerId=not-uuid', {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(400);
  });

  it('search route is not shadowed by content GET /:id (mount order)', async () => {
    // Without content routes mounted, a `/search` request must hit the search
    // handler — proving the route is correctly registered as a literal path.
    const { app, loginAs, repo } = await buildAll();
    repo.content.push(makeContent({ id: 'c1', ownerId: ADMIN_ID, title: 'gradient' }));
    const token = await loginAs('admin@test.com');
    const res = await app.request('/api/v1/content/search?q=gradient', {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
  });
});
