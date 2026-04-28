import { Hono } from 'hono';
import type { Context } from 'hono';
import { z } from 'zod';
import type { UpsertReactionUseCase } from '../../application/interaction/upsert-reaction.use-case.js';
import type { RemoveReactionUseCase } from '../../application/interaction/remove-reaction.use-case.js';
import type { GetReactionSummaryUseCase } from '../../application/interaction/get-reaction-summary.use-case.js';
import type { IAccessChecker } from '../../domain/access/services/access-checker.js';
import { AccessDeniedError } from '../../domain/access/errors/index.js';
import type { AppVariables } from '../../app.js';

const reactionBodySchema = z.object({
  emoji: z.enum(['LOVE', 'THUMBSUP', 'QUESTION']),
});

export interface ReactionRoutesDeps {
  upsertReaction: UpsertReactionUseCase;
  removeReaction: RemoveReactionUseCase;
  getReactionSummary: GetReactionSummaryUseCase;
}

async function checkAccess(
  c: Context<{ Variables: AppVariables }>,
  checker: IAccessChecker,
): Promise<void> {
  const identity = c.get('identity');
  const contentId = c.req.param('contentId')!;
  const linkToken = c.req.query('token') ?? undefined;
  const allowed = await checker.canAccess(identity.userId, contentId, identity.role, linkToken);
  if (!allowed) throw new AccessDeniedError();
}

export function buildReactionRoutes(
  deps: ReactionRoutesDeps,
  checker: IAccessChecker,
): Hono<{ Variables: AppVariables }> {
  const app = new Hono<{ Variables: AppVariables }>();

  app.get('/:contentId/reactions', async (c) => {
    await checkAccess(c, checker);
    const identity = c.get('identity');
    const summary = await deps.getReactionSummary.execute(c.req.param('contentId')!, identity.userId);
    return c.json({ data: summary });
  });

  app.post('/:contentId/reactions', async (c) => {
    await checkAccess(c, checker);
    const identity = c.get('identity');
    const body = reactionBodySchema.parse(await c.req.json());
    const summary = await deps.upsertReaction.execute(c.req.param('contentId')!, identity.userId, body.emoji);
    return c.json({ data: summary });
  });

  app.delete('/:contentId/reactions', async (c) => {
    await checkAccess(c, checker);
    const identity = c.get('identity');
    const summary = await deps.removeReaction.execute(c.req.param('contentId')!, identity.userId);
    return c.json({ data: summary });
  });

  return app;
}
