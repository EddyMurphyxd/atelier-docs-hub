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
import { CreateUserUseCase } from '../../application/access/create-user.use-case.js';
import { DeactivateUserUseCase } from '../../application/access/deactivate-user.use-case.js';
import { CreateTeamUseCase } from '../../application/access/create-team.use-case.js';
import { ManageMembersUseCase } from '../../application/access/manage-members.use-case.js';
import { GrantAccessUseCase } from '../../application/access/grant-access.use-case.js';
import { RevokeAccessUseCase } from '../../application/access/revoke-access.use-case.js';
import { GenerateLinkUseCase } from '../../application/access/generate-link.use-case.js';
import { RevokeLinkUseCase } from '../../application/access/revoke-link.use-case.js';
import { NodeCryptoService } from '../../infrastructure/access/crypto/node-crypto.service.js';
import { ReactionService } from '../../domain/interaction/services/reaction.service.js';
import { CommentService } from '../../domain/interaction/services/comment.service.js';
import { UpsertReactionUseCase } from '../../application/interaction/upsert-reaction.use-case.js';
import { RemoveReactionUseCase } from '../../application/interaction/remove-reaction.use-case.js';
import { GetReactionSummaryUseCase } from '../../application/interaction/get-reaction-summary.use-case.js';
import { AddCommentUseCase } from '../../application/interaction/add-comment.use-case.js';
import { EditCommentUseCase } from '../../application/interaction/edit-comment.use-case.js';
import { DeleteCommentUseCase } from '../../application/interaction/delete-comment.use-case.js';
import { ListCommentsUseCase } from '../../application/interaction/list-comments.use-case.js';
import { MarkedSanitizeHtmlSanitizer } from '../../infrastructure/interaction/sanitizer/marked-sanitize-html.sanitizer.js';
import type { IAccessChecker } from '../../domain/access/services/access-checker.js';
import type { AuthDependencies } from '../../infrastructure/auth/composition-root.js';
import type { AccessDeps } from '../../infrastructure/access/composition-root.js';
import type { InteractionDeps } from '../../infrastructure/interaction/composition-root.js';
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
import type { IReactionRepository } from '../../domain/interaction/ports/reaction.repository.js';
import type { ICommentRepository } from '../../domain/interaction/ports/comment.repository.js';
import type { Reaction, ReactionSummary } from '../../domain/interaction/entities/reaction.js';
import type { Comment, CreateCommentData } from '../../domain/interaction/entities/comment.js';
import type { ReactionEmoji } from '../../domain/interaction/value-objects/reaction-emoji.js';
import { ReactionEmoji as RE } from '../../domain/interaction/value-objects/reaction-emoji.js';
import { Role, GranteeType } from '@ai-content/db';

const ISSUER = 'interaction-http-test';
const CONTENT_ID = 'content-001';

// ─── In-memory auth adapters ──────────────────────────────────────────────────

class InMemoryUserRepository implements UserRepository {
  constructor(private readonly users: User[]) {}
  async findActiveByEmail(email: string) { return this.users.find((u) => u.email === email && u.status === 'active') ?? null; }
  async findActiveById(id: string) { return this.users.find((u) => u.id === id && u.status === 'active') ?? null; }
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

// ─── In-memory access adapters ────────────────────────────────────────────────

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
  async setActive(id: string, active: boolean) { const u = this.users.find((x) => x.id === id); if (u) u.active = active; }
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

// ─── In-memory interaction adapters ──────────────────────────────────────────

class InMemoryReactionRepository implements IReactionRepository {
  private readonly store: Reaction[] = [];

  async upsert(data: { contentId: string; userId: string; emoji: ReactionEmoji }): Promise<Reaction> {
    const existing = this.store.find((r) => r.contentId === data.contentId && r.userId === data.userId);
    if (existing) { existing.emoji = data.emoji; existing.updatedAt = new Date(); return existing; }
    const r: Reaction = { id: `r-${this.store.length + 1}`, ...data, createdAt: new Date(), updatedAt: new Date() };
    this.store.push(r);
    return r;
  }

  async delete(contentId: string, userId: string): Promise<void> {
    const idx = this.store.findIndex((r) => r.contentId === contentId && r.userId === userId);
    if (idx >= 0) this.store.splice(idx, 1);
  }

  async getSummary(contentId: string, viewerId: string): Promise<ReactionSummary> {
    const relevant = this.store.filter((r) => r.contentId === contentId);
    const userRow = relevant.find((r) => r.userId === viewerId);
    const counts = (Object.values(RE) as ReactionEmoji[]).map((emoji) => ({
      emoji,
      count: relevant.filter((r) => r.emoji === emoji).length,
      userReacted: userRow?.emoji === emoji,
    }));
    return { counts, userReaction: (userRow?.emoji ?? null) as ReactionEmoji | null };
  }
}

class InMemoryCommentRepository implements ICommentRepository {
  readonly store: Comment[] = [];
  private readonly authorEmails: Record<string, string>;

  constructor(authorEmails: Record<string, string> = {}) {
    this.authorEmails = authorEmails;
  }

  async create(data: CreateCommentData): Promise<Comment> {
    const c: Comment = {
      id: `c-${this.store.length + 1}`,
      ...data,
      authorEmail: this.authorEmails[data.authorId] ?? 'unknown@test.com',
      editedAt: null,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.store.push(c);
    return c;
  }

  async findById(id: string): Promise<Comment | null> { return this.store.find((c) => c.id === id) ?? null; }

  async findByContent(contentId: string): Promise<Comment[]> {
    return this.store.filter((c) => c.contentId === contentId).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async update(id: string, patch: Partial<Pick<Comment, 'body' | 'sanitizedBody' | 'editedAt' | 'deletedAt'>>): Promise<Comment> {
    const c = this.store.find((x) => x.id === id);
    if (!c) throw new Error(`comment ${id} not found`);
    Object.assign(c, patch, { updatedAt: new Date() });
    return c;
  }

  async getDepth(commentId: string): Promise<number> {
    let depth = 0;
    let current: Comment | undefined = this.store.find((c) => c.id === commentId);
    while (current?.parentId) {
      depth++;
      current = this.store.find((c) => c.id === current!.parentId!);
      if (depth > 6) break;
    }
    return depth;
  }
}

// ─── Build helper ──────────────────────────────────────────────────────────────

let adminHash: string;
beforeAll(async () => { adminHash = await bcrypt.hash('pass-1234', 4); });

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
    admin: { createUser: new CreateUserUseCase(userAdminSvc), deactivateUser: new DeactivateUserUseCase(userAdminSvc), createTeam: new CreateTeamUseCase(teams), manageMembers: new ManageMembersUseCase(members), users: adminUsers, teams, members },
    grants: { grantAccess: new GrantAccessUseCase(grants, clock), revokeAccess: new RevokeAccessUseCase(grants), generateLink: new GenerateLinkUseCase(linkSvc), revokeLink: new RevokeLinkUseCase(links), grants, links, users: adminUsers, teams, baseUrl: 'http://localhost:3000' },
    links: { links, crypto, frontendBase: 'http://localhost:5173' },
  };

  const reactionRepo = new InMemoryReactionRepository();
  const commentRepo = new InMemoryCommentRepository({
    'admin-1': 'admin@test.com',
    'creator-1': 'creator@test.com',
    'reviewer-1': 'reviewer@test.com',
  });
  const sanitizer = new MarkedSanitizeHtmlSanitizer();
  const reactionSvc = new ReactionService(reactionRepo);
  const commentSvc = new CommentService(commentRepo, sanitizer);

  const interactionDeps: InteractionDeps = {
    reactions: {
      upsertReaction: new UpsertReactionUseCase(reactionSvc),
      removeReaction: new RemoveReactionUseCase(reactionSvc),
      getReactionSummary: new GetReactionSummaryUseCase(reactionSvc),
    },
    comments: {
      addComment: new AddCommentUseCase(commentSvc),
      editComment: new EditCommentUseCase(commentSvc),
      deleteComment: new DeleteCommentUseCase(commentSvc),
      listComments: new ListCommentsUseCase(commentSvc),
    },
  };

  const app = buildApp(authDeps, accessDeps, undefined, undefined, undefined, interactionDeps);

  async function loginAs(email: string): Promise<string> {
    const res = await app.request('/api/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'pass-1234' }) });
    const { data } = (await res.json()) as { data: { token: string } };
    return data.token;
  }

  async function grantUserAccess(userId: string) {
    grants.grants.push({ id: `g-auto-${userId}`, contentId: CONTENT_ID, granteeType: GranteeType.USER, granteeId: userId, grantedBy: 'admin-1', expiresAt: null, revokedAt: null, createdAt: new Date() });
  }

  return { app, loginAs, grants, grantUserAccess, commentRepo };
}

// ─── Tests ─────────────────────────────────────────────────────────────────────

const REACTION_URL = `/api/v1/content/${CONTENT_ID}/reactions`;
const COMMENT_URL = `/api/v1/content/${CONTENT_ID}/comments`;

function auth(token: string) { return { authorization: `Bearer ${token}`, 'content-type': 'application/json' }; }

describe('Reaction API', () => {
  it('returns empty summary when no reactions', async () => {
    const { app, loginAs, grantUserAccess } = await buildAll();
    await grantUserAccess('reviewer-1');
    const token = await loginAs('reviewer@test.com');
    const res = await app.request(REACTION_URL, { headers: auth(token) });
    expect(res.status).toBe(200);
    const { data } = (await res.json()) as { data: ReactionSummary };
    expect(data.userReaction).toBeNull();
    expect(data.counts.every((c) => c.count === 0)).toBe(true);
  });

  it('upserts a LOVE reaction (200)', async () => {
    const { app, loginAs, grantUserAccess } = await buildAll();
    await grantUserAccess('reviewer-1');
    const token = await loginAs('reviewer@test.com');
    const res = await app.request(REACTION_URL, { method: 'POST', headers: auth(token), body: JSON.stringify({ emoji: 'LOVE' }) });
    expect(res.status).toBe(200);
    const { data } = (await res.json()) as { data: ReactionSummary };
    expect(data.userReaction).toBe('LOVE');
    expect(data.counts.find((c) => c.emoji === 'LOVE')?.count).toBe(1);
  });

  it('upsert replaces previous emoji', async () => {
    const { app, loginAs, grantUserAccess } = await buildAll();
    await grantUserAccess('reviewer-1');
    const token = await loginAs('reviewer@test.com');
    await app.request(REACTION_URL, { method: 'POST', headers: auth(token), body: JSON.stringify({ emoji: 'LOVE' }) });
    const res = await app.request(REACTION_URL, { method: 'POST', headers: auth(token), body: JSON.stringify({ emoji: 'THUMBSUP' }) });
    const { data } = (await res.json()) as { data: ReactionSummary };
    expect(data.userReaction).toBe('THUMBSUP');
    expect(data.counts.find((c) => c.emoji === 'LOVE')?.count).toBe(0);
    expect(data.counts.find((c) => c.emoji === 'THUMBSUP')?.count).toBe(1);
  });

  it('removes a reaction (200 with empty summary)', async () => {
    const { app, loginAs, grantUserAccess } = await buildAll();
    await grantUserAccess('reviewer-1');
    const token = await loginAs('reviewer@test.com');
    await app.request(REACTION_URL, { method: 'POST', headers: auth(token), body: JSON.stringify({ emoji: 'LOVE' }) });
    const res = await app.request(REACTION_URL, { method: 'DELETE', headers: auth(token) });
    expect(res.status).toBe(200);
    const { data } = (await res.json()) as { data: ReactionSummary };
    expect(data.userReaction).toBeNull();
  });

  it('returns 400 for unknown emoji', async () => {
    const { app, loginAs, grantUserAccess } = await buildAll();
    await grantUserAccess('reviewer-1');
    const token = await loginAs('reviewer@test.com');
    const res = await app.request(REACTION_URL, { method: 'POST', headers: auth(token), body: JSON.stringify({ emoji: 'FIRE' }) });
    expect(res.status).toBe(400);
  });

  it('returns 403 for user without content access', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('reviewer@test.com');
    const res = await app.request(REACTION_URL, { headers: auth(token) });
    expect(res.status).toBe(403);
  });

  it('Admin can react without explicit grant (Admin bypass)', async () => {
    const { app, loginAs } = await buildAll();
    const token = await loginAs('admin@test.com');
    const res = await app.request(REACTION_URL, { method: 'POST', headers: auth(token), body: JSON.stringify({ emoji: 'QUESTION' }) });
    expect(res.status).toBe(200);
  });
});

describe('Comment API', () => {
  it('lists empty comments initially', async () => {
    const { app, loginAs, grantUserAccess } = await buildAll();
    await grantUserAccess('reviewer-1');
    const token = await loginAs('reviewer@test.com');
    const res = await app.request(COMMENT_URL, { headers: auth(token) });
    expect(res.status).toBe(200);
    const { data } = (await res.json()) as { data: Comment[] };
    expect(data).toHaveLength(0);
  });

  it('adds a comment (201)', async () => {
    const { app, loginAs, grantUserAccess } = await buildAll();
    await grantUserAccess('reviewer-1');
    const token = await loginAs('reviewer@test.com');
    const res = await app.request(COMMENT_URL, { method: 'POST', headers: auth(token), body: JSON.stringify({ body: '**hello**' }) });
    expect(res.status).toBe(201);
    const { data } = (await res.json()) as { data: Comment };
    expect(data.body).toBe('**hello**');
    expect(data.sanitizedBody).toContain('<strong>hello</strong>');
    expect(data.parentId).toBeNull();
    expect(data.authorEmail).toBe('reviewer@test.com');
  });

  it('lists comments with authorEmail', async () => {
    const { app, loginAs, grantUserAccess } = await buildAll();
    await grantUserAccess('reviewer-1');
    const token = await loginAs('reviewer@test.com');
    await app.request(COMMENT_URL, { method: 'POST', headers: auth(token), body: JSON.stringify({ body: 'test comment' }) });
    const res = await app.request(COMMENT_URL, { headers: auth(token) });
    expect(res.status).toBe(200);
    const { data } = (await res.json()) as { data: Comment[] };
    expect(data).toHaveLength(1);
    expect(data[0]!.authorEmail).toBe('reviewer@test.com');
  });

  it('adds a threaded reply', async () => {
    const { app, loginAs, grantUserAccess } = await buildAll();
    await grantUserAccess('reviewer-1');
    const token = await loginAs('reviewer@test.com');
    const parentRes = await app.request(COMMENT_URL, { method: 'POST', headers: auth(token), body: JSON.stringify({ body: 'root' }) });
    const { data: parent } = (await parentRes.json()) as { data: Comment };
    const replyRes = await app.request(COMMENT_URL, { method: 'POST', headers: auth(token), body: JSON.stringify({ body: 'reply', parentId: parent.id }) });
    expect(replyRes.status).toBe(201);
    const { data: reply } = (await replyRes.json()) as { data: Comment };
    expect(reply.parentId).toBe(parent.id);
  });

  it('edits own comment (200)', async () => {
    const { app, loginAs, grantUserAccess } = await buildAll();
    await grantUserAccess('reviewer-1');
    const token = await loginAs('reviewer@test.com');
    const createRes = await app.request(COMMENT_URL, { method: 'POST', headers: auth(token), body: JSON.stringify({ body: 'original' }) });
    const { data: comment } = (await createRes.json()) as { data: Comment };
    const editRes = await app.request(`${COMMENT_URL}/${comment.id}`, { method: 'PATCH', headers: auth(token), body: JSON.stringify({ body: 'updated' }) });
    expect(editRes.status).toBe(200);
    const { data: updated } = (await editRes.json()) as { data: Comment };
    expect(updated.body).toBe('updated');
    expect(updated.editedAt).not.toBeNull();
  });

  it('returns 403 when non-author tries to edit', async () => {
    const { app, loginAs, grantUserAccess } = await buildAll();
    await grantUserAccess('reviewer-1');
    await grantUserAccess('creator-1');
    const reviewerToken = await loginAs('reviewer@test.com');
    const creatorToken = await loginAs('creator@test.com');
    const createRes = await app.request(COMMENT_URL, { method: 'POST', headers: auth(reviewerToken), body: JSON.stringify({ body: 'mine' }) });
    const { data: comment } = (await createRes.json()) as { data: Comment };
    const editRes = await app.request(`${COMMENT_URL}/${comment.id}`, { method: 'PATCH', headers: auth(creatorToken), body: JSON.stringify({ body: 'stolen' }) });
    expect(editRes.status).toBe(403);
  });

  it('soft-deletes own comment (204)', async () => {
    const { app, loginAs, grantUserAccess, commentRepo } = await buildAll();
    await grantUserAccess('reviewer-1');
    const token = await loginAs('reviewer@test.com');
    const createRes = await app.request(COMMENT_URL, { method: 'POST', headers: auth(token), body: JSON.stringify({ body: 'bye' }) });
    const { data: comment } = (await createRes.json()) as { data: Comment };
    const delRes = await app.request(`${COMMENT_URL}/${comment.id}`, { method: 'DELETE', headers: auth(token) });
    expect(delRes.status).toBe(204);
    const stored = commentRepo.store.find((c) => c.id === comment.id);
    expect(stored?.deletedAt).toBeInstanceOf(Date);
    expect(stored?.sanitizedBody).toBe('[deleted]');
  });

  it('Admin can delete any comment (204)', async () => {
    const { app, loginAs, grantUserAccess } = await buildAll();
    await grantUserAccess('reviewer-1');
    const reviewerToken = await loginAs('reviewer@test.com');
    const adminToken = await loginAs('admin@test.com');
    const createRes = await app.request(COMMENT_URL, { method: 'POST', headers: auth(reviewerToken), body: JSON.stringify({ body: 'content' }) });
    const { data: comment } = (await createRes.json()) as { data: Comment };
    const delRes = await app.request(`${COMMENT_URL}/${comment.id}`, { method: 'DELETE', headers: auth(adminToken) });
    expect(delRes.status).toBe(204);
  });

  it('returns 400 when body exceeds 2000 chars', async () => {
    const { app, loginAs, grantUserAccess } = await buildAll();
    await grantUserAccess('reviewer-1');
    const token = await loginAs('reviewer@test.com');
    const res = await app.request(COMMENT_URL, { method: 'POST', headers: auth(token), body: JSON.stringify({ body: 'a'.repeat(2001) }) });
    expect(res.status).toBe(400);
  });

  it('sanitizes XSS attempts in comment body', async () => {
    const { app, loginAs, grantUserAccess } = await buildAll();
    await grantUserAccess('reviewer-1');
    const token = await loginAs('reviewer@test.com');
    const res = await app.request(COMMENT_URL, { method: 'POST', headers: auth(token), body: JSON.stringify({ body: '<script>alert(1)</script>' }) });
    expect(res.status).toBe(201);
    const { data } = (await res.json()) as { data: Comment };
    expect(data.sanitizedBody).not.toContain('<script>');
  });

  it('returns 401 without auth token', async () => {
    const { app } = await buildAll();
    const res = await app.request(COMMENT_URL);
    expect(res.status).toBe(401);
  });
});
