import { Hono } from 'hono';
import type { AppVariables } from '../../app.js';
import type { ConversationalSearchUseCase } from '../../application/search/conversational-search.use-case.js';
import { ValidationError } from '../../domain/access/errors/index.js';

export interface ConversationalSearchRoutesDeps {
  conversationalSearch: ConversationalSearchUseCase;
}

export function buildConversationalSearchRoutes(deps: ConversationalSearchRoutesDeps) {
  const app = new Hono<{ Variables: AppVariables }>();

  app.post('/conversational', async (c) => {
    const identity = c.get('identity');
    const body = await c.req.json<Record<string, unknown>>();

    try {
      const result = await deps.conversationalSearch.execute({
        ...(body as Record<string, unknown>),
        userId: identity.userId,
      } as Parameters<typeof deps.conversationalSearch.execute>[0]);
      return c.json({ data: result });
    } catch (err) {
      if (err instanceof ValidationError) {
        return c.json({ error: { code: 'VALIDATION_ERROR', message: err.message } }, 400);
      }
      throw err;
    }
  });

  return app;
}
