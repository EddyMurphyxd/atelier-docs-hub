import { describe, it, expect, beforeAll } from 'vitest';
import { vi } from 'vitest';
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
import { NodeCryptoService } from '../../infrastructure/access/crypto/node-crypto.service.js';
import { UploadContentUseCase } from '../../application/content/upload-content.use-case.js';
import { PublishContentUseCase } from '../../application/content/publish-content.use-case.js';
import { GetPreviewUrlUseCase } from '../../application/content/get-preview-url.use-case.js';
import { UpdateMetadataUseCase } from '../../application/content/update-metadata.use-case.js';
import { GetContentUseCase } from '../../application/content/get-content.use-case.js';
import { GetUploadUrlUseCase } from '../../application/content/get-upload-url.use-case.js';
import { RegisterUploadUseCase } from '../../application/content/register-upload.use-case.js';
import type { IAccessChecker } from '../../domain/access/services/access-checker.js';
import type { IContentRepository, ContentPage } from '../../domain/content/ports/content.repository.js';
import type { IS3Client } from '../../domain/content/ports/s3-client.js';
import type { IAccessServiceClient } from '../../domain/content/ports/access-service.client.js';
import type { AuthDependencies } from '../../infrastructure/auth/composition-root.js';
import type { ContentDeps } from '../../infrastructure/content/composition-root.js';
import type { AuthConfig } from '../../infrastructure/auth/auth-config.js';
import type { Session } from '../../domain/auth/entities/session.js';
import type { User } from '../../domain/auth/entities/user.js';
import type { UserRepository } from '../../domain/auth/ports/user-repository.js';
import type { CreateSessionInput, SessionRepository } from '../../domain/auth/ports/session-repository.js';
import type { Content } from '@ai-content/db';
import { Role } from '@ai-content/db';

const ISSUER = 'content-http-test';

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
    const s: Session = { id: `s-${this.created.length + 1}`, userId: i.userId, jti: i.jti, issuedAt: i.issuedAt, expiresAt: i.expiresAt, userAgent: i.userAgent, ip: i.ip };
    this.created.push(s);
    return s;
  }
  async findByJti(jti: string) { return this.created.find((s) => s.jti === jti) ?? null; }
}

// ─── Content in-memory adapters ───────────────────────────────────────────────

class InMemoryContentRepository implements IContentRepository {
  readonly items: Content[] = [];
  private nextId = 1;

  async save(data: Omit<Content, 'id' | 'createdAt' | 'updatedAt'>): Promise<Content> {
    const item: Content = { id: `c-${this.nextId++}`, ...data, createdAt: new Date(), updatedAt: new Date() };
    this.items.push(item);
    return item;
  }

  async findById(id: string): Promise<Content | null> {
    return this.items.find((c) => c.id === id) ?? null;
  }

  async findByOwner(ownerId: string, _cursor?: string, limit = 20): Promise<ContentPage> {
    const items = this.items.filter((c) => c.ownerId === ownerId).slice(0, limit);
    return { items, nextCursor: null };
  }

  async update(id: string, patch: Partial<Content>): Promise<Content> {
    const item = this.items.find((c) => c.id === id);
    if (!item) throw new Error(`Content not found: ${id}`);
    Object.assign(item, patch, { updatedAt: new Date() });
    return item;
  }
}

class InMemoryS3Client implements IS3Client {
  async putObject(_key: string, _body: Buffer): Promise<{ versionId: string | undefined; etag: string }> {
    return { versionId: 'v1', etag: '"fake-etag"' };
  }
  async getPresignedUrl(key: string, _ttl: number): Promise<string> {
    return `https://s3.example.com/${key}?X-Amz-Signature=fake`;
  }
  async createPresignedUploadUrl(key: string, _mimeType: string, _ttl: number): Promise<string> {
    return `https://s3.example.com/${key}?X-Amz-Signature=fake-put`;
  }
  async getObject(_key: string, _maxBytes?: number): Promise<Buffer> {
    return Buffer.alloc(0);
  }
}

class InMemoryAccessChecker implements IAccessChecker {
  constructor(private readonly grants: Set<string> = new Set()) {}
  async canAccess(userId: string, contentId: string, role: Role): Promise<boolean> {
    if (role === 'ADMIN') return true;
    return this.grants.has(`${userId}:${contentId}`);
  }
  grant(userId: string, contentId: string) { this.grants.add(`${userId}:${contentId}`); }
}

class InMemoryAccessServiceClient implements IAccessServiceClient {
  readonly calls: Array<{ contentId: string; creatorId: string }> = [];
  async grantDefaultTeamAccess(contentId: string, creatorId: string): Promise<void> {
    this.calls.push({ contentId, creatorId });
  }
}

// ─── Build helpers ────────────────────────────────────────────────────────────

let adminHash: string;
beforeAll(async () => { adminHash = await bcrypt.hash('pass-1234', 4); });

async function buildAll() {
  const { privateKeyPem, publicKeyPem } = getTestKeypair();
  const clock = new FakeClock(new Date());
  const config: AuthConfig = {
    issuer: ISSUER, privateKeyPem, publicKeyPem, accessTtlSeconds: 3600,
    issueLocal: true, rateLimit: { maxAttempts: 5, windowSeconds: 900 },
  };

  const authUsers = new InMemoryUserRepository([
    { id: 'admin-1', email: 'admin@test.com', passwordHash: adminHash, displayName: 'Admin', role: Role.ADMIN, status: 'active' },
    { id: 'creator-1', email: 'creator@test.com', passwordHash: adminHash, displayName: 'Creator', role: Role.CREATOR, status: 'active' },
    { id: 'reviewer-1', email: 'reviewer@test.com', passwordHash: adminHash, displayName: 'Reviewer', role: Role.REVIEWER, status: 'active' },
  ]);
  const sessions = new InMemorySessionRepository();
  const hasher = new BcryptPasswordHasher(4);
  const issuer = new JoseTokenIssuer({ issuer: ISSUER, privateKeyPem, ttlSeconds: 3600 }, clock);
  const validator = new JoseTokenValidator({ issuer: ISSUER, publicKeyPem });
  const authenticator = new CredentialAuthenticator(authUsers, hasher);
  const rateLimiter = new InMemoryRateLimiter(config.rateLimit, clock);

  const authDeps: AuthDependencies = {
    config, prisma: {} as never,
    tokenIssuer: issuer,
    login: new LoginUseCase(authenticator, issuer, sessions, rateLimiter),
    validateToken: new ValidateTokenUseCase(validator),
  };

  const repo = new InMemoryContentRepository();
  const s3 = new InMemoryS3Client();
  const checker = new InMemoryAccessChecker();
  const accessClient = new InMemoryAccessServiceClient();

  const upload = new UploadContentUseCase(repo, s3, 'test-bucket', 'AES256');
  const publish = new PublishContentUseCase(repo, accessClient);
  const getPreviewUrl = new GetPreviewUrlUseCase(repo, s3, checker);
  const updateMetadata = new UpdateMetadataUseCase(repo);
  const getContent = new GetContentUseCase(repo, checker);
  const getUploadUrl = new GetUploadUrlUseCase(s3, 'test-bucket');
  const registerUpload = new RegisterUploadUseCase(repo, s3);

  const contentDeps: ContentDeps = { routes: { upload, publish, getPreviewUrl, updateMetadata, getContent, getUploadUrl, registerUpload } };
  const app = buildApp(authDeps, undefined, contentDeps);

  async function loginAs(email: string) {
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: 'pass-1234' }),
    });
    const { data } = (await res.json()) as { data: { token: string } };
    return data.token;
  }

  return { app, loginAs, repo, checker, accessClient };
}

function makeFormData(overrides: Record<string, string> = {}) {
  const fd = new FormData();
  const defaults: Record<string, string> = {
    kind: 'TEXT', title: 'Test Doc', description: 'A test', tags: 'tag1,tag2',
  };
  const merged = { ...defaults, ...overrides };
  for (const [k, v] of Object.entries(merged)) fd.append(k, v);
  const blob = new Blob(['hello world'], { type: 'text/plain' });
  fd.append('file', blob, 'hello.txt');
  return fd;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('Content API — upload', () => {
  it('Creator can upload a file (201)', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('creator@test.com');

    const res = await app.request('/api/v1/content/upload', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      body: makeFormData(),
    });

    expect(res.status).toBe(201);
    const { data } = await res.json() as { data: Content };
    expect(data.title).toBe('Test Doc');
    expect(data.publishedAt).toBeNull();
    expect(data.checksum).toMatch(/^[a-f0-9]{64}$/);
  });

  it('Reviewer cannot upload (403)', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('reviewer@test.com');

    const res = await app.request('/api/v1/content/upload', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      body: makeFormData(),
    });

    expect(res.status).toBe(403);
  });

  it('Returns 400 when kind is invalid', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('creator@test.com');

    const res = await app.request('/api/v1/content/upload', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      body: makeFormData({ kind: 'VIDEO' }),
    });

    expect(res.status).toBe(400);
  });
});

describe('Content API — publish', () => {
  it('Creator can publish own content (200)', async () => {
    const { app, loginAs, repo, accessClient } = await buildAll();
    const token = await loginAs('creator@test.com');

    // Upload first
    await app.request('/api/v1/content/upload', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      body: makeFormData(),
    });

    const contentId = repo.items[0]!.id;
    const res = await app.request(`/api/v1/content/${contentId}/publish`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    });

    expect(res.status).toBe(200);
    const { data } = await res.json() as { data: Content };
    expect(data.publishedAt).toBeTruthy();
    expect(data.embeddingPending).toBe(true);
    expect(accessClient.calls[0]?.contentId).toBe(contentId);
  });

  it('Returns 409 when content is already published', async () => {
    const { app, loginAs, repo } = await buildAll();
    const token = await loginAs('creator@test.com');

    await app.request('/api/v1/content/upload', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: makeFormData() });
    const contentId = repo.items[0]!.id;

    await app.request(`/api/v1/content/${contentId}/publish`, { method: 'POST', headers: { authorization: `Bearer ${token}` } });
    const res = await app.request(`/api/v1/content/${contentId}/publish`, { method: 'POST', headers: { authorization: `Bearer ${token}` } });

    expect(res.status).toBe(409);
  });

  it('Returns 404 for non-existent content', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('creator@test.com');

    const res = await app.request('/api/v1/content/does-not-exist/publish', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(res.status).toBe(404);
  });
});

describe('Content API — preview', () => {
  it('Admin can get a pre-signed URL', async () => {
    const { app, loginAs, repo } = await buildAll();
    const creatorToken = await loginAs('creator@test.com');
    const adminToken = await loginAs('admin@test.com');

    await app.request('/api/v1/content/upload', { method: 'POST', headers: { authorization: `Bearer ${creatorToken}` }, body: makeFormData() });
    const contentId = repo.items[0]!.id;

    const res = await app.request(`/api/v1/content/${contentId}/preview`, {
      headers: { authorization: `Bearer ${adminToken}` },
    });

    expect(res.status).toBe(200);
    const { data } = await res.json() as { data: { url: string; expiresAt: string } };
    expect(data.url).toContain('s3.example.com');
    expect(data.expiresAt).toBeDefined();
  });

  it('Returns 403 when user has no access', async () => {
    const { app, loginAs, repo } = await buildAll();
    const creatorToken = await loginAs('creator@test.com');
    const reviewerToken = await loginAs('reviewer@test.com');

    await app.request('/api/v1/content/upload', { method: 'POST', headers: { authorization: `Bearer ${creatorToken}` }, body: makeFormData() });
    const contentId = repo.items[0]!.id;

    const res = await app.request(`/api/v1/content/${contentId}/preview`, {
      headers: { authorization: `Bearer ${reviewerToken}` },
    });

    expect(res.status).toBe(403);
  });
});

describe('Content API — update metadata', () => {
  it('Creator can update own content metadata (200)', async () => {
    const { app, loginAs, repo } = await buildAll();
    const token = await loginAs('creator@test.com');

    await app.request('/api/v1/content/upload', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: makeFormData() });
    const contentId = repo.items[0]!.id;

    const res = await app.request(`/api/v1/content/${contentId}`, {
      method: 'PATCH',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Updated Title', tags: ['new'] }),
    });

    expect(res.status).toBe(200);
    const { data } = await res.json() as { data: Content };
    expect(data.title).toBe('Updated Title');
    expect(data.tags).toEqual(['new']);
  });

  it('Reviewer cannot update metadata (403)', async () => {
    const { app, loginAs, repo } = await buildAll();
    const creatorToken = await loginAs('creator@test.com');
    const reviewerToken = await loginAs('reviewer@test.com');

    await app.request('/api/v1/content/upload', { method: 'POST', headers: { authorization: `Bearer ${creatorToken}` }, body: makeFormData() });
    const contentId = repo.items[0]!.id;

    const res = await app.request(`/api/v1/content/${contentId}`, {
      method: 'PATCH',
      headers: { authorization: `Bearer ${reviewerToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Hacked' }),
    });

    expect(res.status).toBe(403);
  });
});

// `Content API — list` was removed in bolt 005-search-service:
// `GET /api/v1/content` is now owned by the Search BC (browse with access filter).
// Browse + search integration tests live in apps/backend/src/api/search/search.http.test.ts.
