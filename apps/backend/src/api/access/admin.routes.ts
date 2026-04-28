import { Hono } from 'hono';
import { z } from 'zod';
import { Role } from '@ai-content/db';
import type { CreateUserUseCase } from '../../application/access/create-user.use-case.js';
import type { DeactivateUserUseCase } from '../../application/access/deactivate-user.use-case.js';
import type { CreateTeamUseCase } from '../../application/access/create-team.use-case.js';
import type { ManageMembersUseCase } from '../../application/access/manage-members.use-case.js';
import type { UserAdminRepository } from '../../domain/access/ports/user.repository.js';
import type { TeamRepository } from '../../domain/access/ports/team.repository.js';
import type { AppVariables } from '../../app.js';
import { requireRole } from '../auth/jwt.middleware.js';

const createUserSchema = z.object({
  email: z.string().email(),
  role: z.nativeEnum(Role),
  password: z.string().min(8),
  displayName: z.string().min(1),
});

const createTeamSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
});

const addMemberSchema = z.object({ email: z.string().email() });

export interface AdminRoutesDeps {
  createUser: CreateUserUseCase;
  deactivateUser: DeactivateUserUseCase;
  createTeam: CreateTeamUseCase;
  manageMembers: ManageMembersUseCase;
  users: UserAdminRepository;
  teams: TeamRepository;
  members: import('../../domain/access/ports/team.repository.js').TeamMemberRepository;
}

export function buildAdminRoutes(deps: AdminRoutesDeps): Hono<{ Variables: AppVariables }> {
  const app = new Hono<{ Variables: AppVariables }>();
  app.use('*', requireRole('ADMIN'));

  app.post('/users', async (c) => {
    const body = createUserSchema.parse(await c.req.json());
    const user = await deps.createUser.execute(body);
    const { passwordHash: _, ...safe } = user;
    return c.json({ data: safe }, 201);
  });

  app.get('/users', async (c) => {
    const email = c.req.query('email');
    if (email) {
      const user = await deps.users.findByEmail(email);
      if (!user) return c.json({ error: 'not_found' }, 404);
      const { passwordHash: _, ...safe } = user;
      return c.json({ data: safe });
    }
    const cursor = c.req.query('cursor');
    const limit = Math.min(Number(c.req.query('limit') ?? 20), 100);
    const result = await deps.users.findAll({ cursor, limit });
    return c.json({ data: result.items.map(({ passwordHash: _, ...u }) => u), meta: { nextCursor: result.nextCursor } });
  });

  app.delete('/users/:userId', async (c) => {
    const identity = c.get('identity');
    await deps.deactivateUser.execute(c.req.param('userId'), identity.userId);
    return c.body(null, 204);
  });

  app.post('/teams', async (c) => {
    const body = createTeamSchema.parse(await c.req.json());
    const team = await deps.createTeam.execute(body.name, body.description);
    return c.json({ data: team }, 201);
  });

  app.get('/teams', async (c) => {
    const cursor = c.req.query('cursor');
    const limit = Math.min(Number(c.req.query('limit') ?? 20), 100);
    const result = await deps.teams.findAll({ cursor, limit });
    return c.json({ data: result.items, meta: { nextCursor: result.nextCursor } });
  });

  app.get('/teams/:teamId/members', async (c) => {
    const rows = await deps.members.findByTeam(c.req.param('teamId'));
    const emails: string[] = [];
    for (const row of rows) {
      const user = await deps.users.findById(row.userId);
      if (user) emails.push(user.email);
    }
    return c.json({ data: emails });
  });

  app.post('/teams/:teamId/members', async (c) => {
    const body = addMemberSchema.parse(await c.req.json());
    const user = await deps.users.findByEmail(body.email);
    if (!user) return c.json({ error: 'user_not_found' }, 404);
    await deps.manageMembers.addMember(c.req.param('teamId'), user.id);
    return c.body(null, 204);
  });

  app.delete('/teams/:teamId/members/:userId', async (c) => {
    const param = c.req.param('userId');
    // Support removal by email (contains @) or raw userId
    let resolvedId = param;
    if (param.includes('@')) {
      const user = await deps.users.findByEmail(param);
      if (!user) return c.json({ error: 'user_not_found' }, 404);
      resolvedId = user.id;
    }
    await deps.manageMembers.removeMember(c.req.param('teamId'), resolvedId);
    return c.body(null, 204);
  });

  return app;
}
