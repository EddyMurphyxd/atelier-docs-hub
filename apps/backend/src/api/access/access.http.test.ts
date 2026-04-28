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
import { UserAdminService } from '../../domain/access/services/user-admin.service.js';
import { ShareableLinkService } from '../../domain/access/services/shareable-link.service.js';
import type { IAccessChecker } from '../../domain/access/services/access-checker.js';
import { CreateUserUseCase } from '../../application/access/create-user.use-case.js';
import { DeactivateUserUseCase } from '../../application/access/deactivate-user.use-case.js';
import { CreateTeamUseCase } from '../../application/access/create-team.use-case.js';
import { ManageMembersUseCase } from '../../application/access/manage-members.use-case.js';
import { GrantAccessUseCase } from '../../application/access/grant-access.use-case.js';
import { RevokeAccessUseCase } from '../../application/access/revoke-access.use-case.js';
import { GenerateLinkUseCase } from '../../application/access/generate-link.use-case.js';
import { RevokeLinkUseCase } from '../../application/access/revoke-link.use-case.js';
import { NodeCryptoService } from '../../infrastructure/access/crypto/node-crypto.service.js';
import type { AuthDependencies } from '../../infrastructure/auth/composition-root.js';
import type { AccessDeps } from '../../infrastructure/access/composition-root.js';
import type { AuthConfig } from '../../infrastructure/auth/auth-config.js';
import type { Session } from '../../domain/auth/entities/session.js';
import type { User } from '../../domain/auth/entities/user.js';
import type { UserRepository } from '../../domain/auth/ports/user-repository.js';
import type { CreateSessionInput, SessionRepository } from '../../domain/auth/ports/session-repository.js';
import type { UserAdminRepository, AccessUser } from '../../domain/access/ports/user.repository.js';
import type { TeamRepository, TeamMemberRepository, Team } from '../../domain/access/ports/team.repository.js';
import type { ContentGrantRepository, UpsertGrantData } from '../../domain/access/ports/content-grant.repository.js';
import type { ShareableLinkRepository, CreateLinkData } from '../../domain/access/ports/shareable-link.repository.js';
import type { CryptoService } from '../../domain/access/ports/crypto.port.js';
import type { ContentGrant } from '../../domain/access/entities/content-grant.js';
import type { ShareableLink } from '../../domain/access/entities/shareable-link.js';
import { Role, GranteeType } from '@ai-content/db';

const ISSUER = 'access-http-test';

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

// ─── Access in-memory adapters ────────────────────────────────────────────────

class InMemoryUserAdminRepository implements UserAdminRepository {
  readonly users: AccessUser[] = [];
  async findById(id: string) { return this.users.find((u) => u.id === id) ?? null; }
  async findByEmail(email: string) { return this.users.find((u) => u.email === email) ?? null; }
  async findAll() { return { items: this.users, nextCursor: null }; }
  async create(data: Parameters<UserAdminRepository['create']>[0]): Promise<AccessUser> {
    const u: AccessUser = { id: `u-${this.users.length + 2}`, ...data, active: true, createdAt: new Date() };
    this.users.push(u);
    return u;
  }
  async setActive(id: string, active: boolean) {
    const u = this.users.find((x) => x.id === id);
    if (u) u.active = active;
  }
}

class InMemoryTeamRepository implements TeamRepository {
  readonly teams: Team[] = [];
  async findById(id: string) { return this.teams.find((t) => t.id === id) ?? null; }
  async findAll() { return { items: this.teams, nextCursor: null }; }
  async create(data: Parameters<TeamRepository['create']>[0]): Promise<Team> {
    const t: Team = { id: `t-${this.teams.length + 1}`, name: data.name, description: data.description ?? null, createdAt: new Date() };
    this.teams.push(t);
    return t;
  }
}

class InMemoryTeamMemberRepository implements TeamMemberRepository {
  readonly memberships: Array<{ teamId: string; userId: string }> = [];
  async getTeamIdsForUser(userId: string) { return this.memberships.filter((m) => m.userId === userId).map((m) => m.teamId); }
  async addMember(teamId: string, userId: string) { if (!this.memberships.find((m) => m.teamId === teamId && m.userId === userId)) this.memberships.push({ teamId, userId }); }
  async removeMember(teamId: string, userId: string) { const i = this.memberships.findIndex((m) => m.teamId === teamId && m.userId === userId); if (i >= 0) this.memberships.splice(i, 1); }
  async findByTeam(teamId: string) { return this.memberships.filter((m) => m.teamId === teamId).map((m) => ({ ...m, joinedAt: new Date() })); }
}

class InMemoryContentGrantRepository implements ContentGrantRepository {
  readonly grants: ContentGrant[] = [];
  async findForContent(contentId: string) { return this.grants.filter((g) => g.contentId === contentId); }
  async upsert(data: UpsertGrantData): Promise<ContentGrant> {
    const existing = this.grants.find((g) => g.contentId === data.contentId && g.granteeType === data.granteeType && g.granteeId === data.granteeId);
    if (existing) { existing.expiresAt = data.expiresAt; existing.revokedAt = null; return existing; }
    const g: ContentGrant = { id: `g-${this.grants.length + 1}`, ...data, revokedAt: null, createdAt: new Date() };
    this.grants.push(g);
    return g;
  }
  async revoke(grantId: string) { const g = this.grants.find((x) => x.id === grantId); if (g) g.revokedAt = new Date(); }
}

class InMemoryShareableLinkRepository implements ShareableLinkRepository {
  readonly links: ShareableLink[] = [];
  async findByTokenHash(hash: string) { return this.links.find((l) => l.tokenHash === hash) ?? null; }
  async findForContent(contentId: string) { return this.links.filter((l) => l.contentId === contentId); }
  async create(data: CreateLinkData): Promise<ShareableLink> {
    const l: ShareableLink = { id: `lnk-${this.links.length + 1}`, ...data, revokedAt: null, createdAt: new Date() };
    this.links.push(l);
    return l;
  }
  async revoke(linkId: string) { const l = this.links.find((x) => x.id === linkId); if (l) l.revokedAt = new Date(); }
}

// ─── Fake AccessChecker (no Prisma needed) ───────────────────────────────────

class InMemoryAccessChecker implements IAccessChecker {
  constructor(
    private readonly grants: InMemoryContentGrantRepository,
    private readonly links: InMemoryShareableLinkRepository,
    private readonly members: InMemoryTeamMemberRepository,
    private readonly crypto: CryptoService,
  ) {}

  async canAccess(userId: string, contentId: string, role: Role, linkToken?: string): Promise<boolean> {
    if (role === 'ADMIN') return true;
    const now = new Date();
    const tokenHash = linkToken ? this.crypto.sha256hex(linkToken) : null;

    const contentGrants = this.grants.grants.filter((g) => g.contentId === contentId && !g.revokedAt && (g.expiresAt === null || g.expiresAt > now));
    if (contentGrants.some((g) => g.granteeType === GranteeType.USER && g.granteeId === userId)) return true;
    const teamIds = await this.members.getTeamIdsForUser(userId);
    if (contentGrants.some((g) => g.granteeType === GranteeType.TEAM && teamIds.includes(g.granteeId))) return true;
    if (tokenHash) {
      const link = await this.links.findByTokenHash(tokenHash);
      if (link && !link.revokedAt && link.expiresAt > now) return true;
    }
    return false;
  }
}

// ─── Build helpers ────────────────────────────────────────────────────────────

let adminHash: string;
beforeAll(async () => { adminHash = await bcrypt.hash('admin-pass-1', 4); });

async function buildAll() {
  const { privateKeyPem, publicKeyPem } = getTestKeypair();
  const clock = new FakeClock(new Date());
  const crypto = new NodeCryptoService();

  const config: AuthConfig = { issuer: ISSUER, privateKeyPem, publicKeyPem, accessTtlSeconds: 3600, issueLocal: true, rateLimit: { maxAttempts: 5, windowSeconds: 900 } };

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

  const adminUsers = new InMemoryUserAdminRepository();
  const teams = new InMemoryTeamRepository();
  const members = new InMemoryTeamMemberRepository();
  const grants = new InMemoryContentGrantRepository();
  const links = new InMemoryShareableLinkRepository();
  const checker = new InMemoryAccessChecker(grants, links, members, crypto);
  const userAdminSvc = new UserAdminService(adminUsers, hasher);
  const linkSvc = new ShareableLinkService(links, crypto, clock);

  const accessDeps: AccessDeps = {
    checker,
    members,
    admin: {
      createUser: new CreateUserUseCase(userAdminSvc),
      deactivateUser: new DeactivateUserUseCase(userAdminSvc),
      createTeam: new CreateTeamUseCase(teams),
      manageMembers: new ManageMembersUseCase(members),
      users: adminUsers,
      teams,
      members,
    },
    grants: {
      grantAccess: new GrantAccessUseCase(grants, clock),
      revokeAccess: new RevokeAccessUseCase(grants),
      generateLink: new GenerateLinkUseCase(linkSvc),
      revokeLink: new RevokeLinkUseCase(links),
      grants,
      links,
      users: adminUsers,
      teams,
      baseUrl: 'http://localhost:3000',
    },
    links: { links, crypto, frontendBase: 'http://localhost:5173' },
  };

  const app = buildApp(authDeps, accessDeps);

  async function loginAs(email: string) {
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: 'admin-pass-1' }),
    });
    const { data } = (await res.json()) as { data: { token: string } };
    return data.token;
  }

  return { app, loginAs, grants, links, members, teams, checker };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('Admin API — users', () => {
  it('Admin can create a user (201)', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('admin@test.com');
    const res = await app.request('/api/v1/admin/users', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ email: 'new@test.com', role: 'REVIEWER', password: 'secure-pass', displayName: 'New' }),
    });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { data: { email: string } };
    expect(body.data.email).toBe('new@test.com');
  });

  it('Non-admin gets 403 on user creation', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('creator@test.com');
    const res = await app.request('/api/v1/admin/users', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ email: 'x@test.com', role: 'REVIEWER', password: 'secure-pass', displayName: 'X' }),
    });
    expect(res.status).toBe(403);
  });

  it('Returns 409 on duplicate email', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('admin@test.com');
    const body = JSON.stringify({ email: 'dup@test.com', role: 'REVIEWER', password: 'secure-pass', displayName: 'Dup' });
    const headers = { 'content-type': 'application/json', authorization: `Bearer ${token}` };
    await app.request('/api/v1/admin/users', { method: 'POST', headers, body });
    const res = await app.request('/api/v1/admin/users', { method: 'POST', headers, body });
    expect(res.status).toBe(409);
  });
});

describe('Admin API — teams', () => {
  it('Admin can create a team (201)', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('admin@test.com');
    const res = await app.request('/api/v1/admin/teams', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: 'Engineering' }),
    });
    expect(res.status).toBe(201);
  });

  it('Admin can add and remove members', async () => {
    const { app, loginAs, teams, members } = await buildAll();
    const token = await loginAs('admin@test.com');
    const teamRes = await app.request('/api/v1/admin/teams', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: 'Dev Team' }),
    });
    const { data: team } = (await teamRes.json()) as { data: Team };

    await app.request(`/api/v1/admin/teams/${team.id}/members`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ userId: 'reviewer-1' }),
    });
    expect(await members.getTeamIdsForUser('reviewer-1')).toContain(team.id);

    const removeRes = await app.request(`/api/v1/admin/teams/${team.id}/members/reviewer-1`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(removeRes.status).toBe(204);
    expect(await members.getTeamIdsForUser('reviewer-1')).not.toContain(team.id);
  });
});

describe('Content grants API', () => {
  it('Creator can grant access to a user (201)', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('creator@test.com');
    const res = await app.request('/api/v1/content/content-abc/grants', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ granteeType: 'USER', granteeId: 'reviewer-1' }),
    });
    expect(res.status).toBe(201);
  });

  it('Reviewer cannot grant access (403)', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('reviewer@test.com');
    const res = await app.request('/api/v1/content/content-abc/grants', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ granteeType: 'USER', granteeId: 'reviewer-1' }),
    });
    expect(res.status).toBe(403);
  });

  it('Creator can revoke a grant (204)', async () => {
    const { app, loginAs, grants } = await buildAll();
    const token = await loginAs('creator@test.com');
    await app.request('/api/v1/content/content-abc/grants', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ granteeType: 'USER', granteeId: 'reviewer-1' }),
    });
    const grantId = grants.grants[0]!.id;
    const res = await app.request(`/api/v1/content/content-abc/grants/${grantId}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(204);
    expect(grants.grants[0]!.revokedAt).not.toBeNull();
  });

  it('Returns 400 when expiry is in the past', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('creator@test.com');
    const res = await app.request('/api/v1/content/content-abc/grants', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ granteeType: 'USER', granteeId: 'reviewer-1', expiresAt: '2020-01-01T00:00:00Z' }),
    });
    expect(res.status).toBe(400);
  });
});

describe('Shareable links API', () => {
  it('Creator can generate a shareable link (201)', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('creator@test.com');
    const res = await app.request('/api/v1/content/content-xyz/links', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ preset: '1h' }),
    });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { data: { url: string; expiresAt: string } };
    expect(body.data.url).toMatch(/\/s\//);
    expect(body.data.expiresAt).toBeTruthy();
  });

  it('Reviewer cannot generate a link (403)', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('reviewer@test.com');
    const res = await app.request('/api/v1/content/content-xyz/links', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ preset: '1h' }),
    });
    expect(res.status).toBe(403);
  });

  it('Creator can revoke a link (204)', async () => {
    const { app, loginAs, links } = await buildAll();
    const token = await loginAs('creator@test.com');
    await app.request('/api/v1/content/content-xyz/links', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ preset: '24h' }),
    });
    const linkId = links.links[0]!.id;
    const res = await app.request(`/api/v1/content/content-xyz/links/${linkId}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(204);
    expect(links.links[0]!.revokedAt).not.toBeNull();
  });
});

describe('Access checker', () => {
  it('Admin always has access', async () => {
    const { checker } = await buildAll();
    expect(await checker.canAccess('admin-1', 'any-content', Role.ADMIN)).toBe(true);
  });

  it('User with direct grant has access', async () => {
    const { checker, grants } = await buildAll();
    await grants.upsert({ contentId: 'c1', granteeType: GranteeType.USER, granteeId: 'reviewer-1', grantedBy: 'creator-1', expiresAt: null });
    expect(await checker.canAccess('reviewer-1', 'c1', Role.REVIEWER)).toBe(true);
  });

  it('User with team grant has access', async () => {
    const { checker, grants, members } = await buildAll();
    await members.addMember('team-1', 'reviewer-1');
    await grants.upsert({ contentId: 'c1', granteeType: GranteeType.TEAM, granteeId: 'team-1', grantedBy: 'creator-1', expiresAt: null });
    expect(await checker.canAccess('reviewer-1', 'c1', Role.REVIEWER)).toBe(true);
  });

  it('User without any grant is denied', async () => {
    const { checker } = await buildAll();
    expect(await checker.canAccess('reviewer-1', 'c1', Role.REVIEWER)).toBe(false);
  });

  it('Expired grant denies access', async () => {
    const { checker, grants } = await buildAll();
    const past = new Date(Date.now() - 1000);
    await grants.upsert({ contentId: 'c1', granteeType: GranteeType.USER, granteeId: 'reviewer-1', grantedBy: 'creator-1', expiresAt: past });
    expect(await checker.canAccess('reviewer-1', 'c1', Role.REVIEWER)).toBe(false);
  });

  it('Revoked grant denies access', async () => {
    const { checker, grants } = await buildAll();
    await grants.upsert({ contentId: 'c1', granteeType: GranteeType.USER, granteeId: 'reviewer-1', grantedBy: 'creator-1', expiresAt: null });
    const g = grants.grants[0]!;
    g.revokedAt = new Date();
    expect(await checker.canAccess('reviewer-1', 'c1', Role.REVIEWER)).toBe(false);
  });
});
