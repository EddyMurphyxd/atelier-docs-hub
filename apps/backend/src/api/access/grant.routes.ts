import { Hono } from 'hono';
import { z } from 'zod';
import { GranteeType } from '@ai-content/db';
import type { GrantAccessUseCase } from '../../application/access/grant-access.use-case.js';
import type { RevokeAccessUseCase } from '../../application/access/revoke-access.use-case.js';
import type { GenerateLinkUseCase } from '../../application/access/generate-link.use-case.js';
import type { RevokeLinkUseCase } from '../../application/access/revoke-link.use-case.js';
import type { ContentGrantRepository } from '../../domain/access/ports/content-grant.repository.js';
import type { ShareableLinkRepository } from '../../domain/access/ports/shareable-link.repository.js';
import type { UserAdminRepository } from '../../domain/access/ports/user.repository.js';
import type { TeamRepository } from '../../domain/access/ports/team.repository.js';
import type { AppVariables } from '../../app.js';
import { requireRole } from '../auth/jwt.middleware.js';

const grantSchema = z.object({
  granteeType: z.nativeEnum(GranteeType),
  granteeId: z.string().min(1),
  expiresAt: z.string().datetime().optional(),
});

const linkSchema = z.object({
  preset: z.enum(['1h', '24h', '7d', 'custom']),
  expiresAt: z.string().datetime().optional(),
});

export interface GrantRoutesDeps {
  grantAccess: GrantAccessUseCase;
  revokeAccess: RevokeAccessUseCase;
  generateLink: GenerateLinkUseCase;
  revokeLink: RevokeLinkUseCase;
  grants: ContentGrantRepository;
  links: ShareableLinkRepository;
  users: UserAdminRepository;
  teams: TeamRepository;
  baseUrl: string;
}

export function buildGrantRoutes(deps: GrantRoutesDeps): Hono<{ Variables: AppVariables }> {
  const app = new Hono<{ Variables: AppVariables }>();
  app.use('*', requireRole('CREATOR', 'ADMIN'));

  app.get('/:contentId/grants', async (c) => {
    const items = await deps.grants.findForContent(c.req.param('contentId'));
    const enriched = await Promise.all(
      items.map(async (g) => {
        if (g.granteeType === 'USER') {
          const user = await deps.users.findById(g.granteeId);
          return { ...g, granteeName: user?.email ?? g.granteeId };
        }
        const team = await deps.teams.findById(g.granteeId);
        return { ...g, granteeName: team?.name ?? g.granteeId };
      }),
    );
    return c.json({ data: enriched });
  });

  app.post('/:contentId/grants', async (c) => {
    const identity = c.get('identity');
    const body = grantSchema.parse(await c.req.json());
    const grant = await deps.grantAccess.execute({
      contentId: c.req.param('contentId'),
      granteeType: body.granteeType,
      granteeId: body.granteeId,
      grantedBy: identity.userId,
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
    });
    return c.json({ data: grant }, 201);
  });

  app.delete('/:contentId/grants/:grantId', async (c) => {
    const identity = c.get('identity');
    await deps.revokeAccess.execute(c.req.param('grantId'), identity.userId);
    return c.body(null, 204);
  });

  app.get('/:contentId/links', async (c) => {
    const items = await deps.links.findForContent(c.req.param('contentId'));
    return c.json({ data: items });
  });

  app.post('/:contentId/links', async (c) => {
    const identity = c.get('identity');
    const body = linkSchema.parse(await c.req.json());
    const { link, rawToken } = await deps.generateLink.execute({
      contentId: c.req.param('contentId'),
      createdBy: identity.userId,
      preset: body.preset,
      customDate: body.expiresAt ? new Date(body.expiresAt) : undefined,
    });
    const url = `${deps.baseUrl}/s/${rawToken}`;
    return c.json({ data: { id: link.id, url, expiresAt: link.expiresAt } }, 201);
  });

  app.delete('/:contentId/links/:linkId', async (c) => {
    const identity = c.get('identity');
    await deps.revokeLink.execute(c.req.param('linkId'), identity.userId);
    return c.body(null, 204);
  });

  return app;
}
