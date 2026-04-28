import { Hono } from 'hono';
import { z } from 'zod';
import type { AppVariables } from '../../app.js';
import type { ApiKeyDeps } from '../../infrastructure/api-key/composition-root.js';

const createBodySchema = z.object({
  label: z.string().min(1).max(100),
});

const exchangeBodySchema = z.object({
  key: z.string().min(8).max(200),
});

export function buildApiKeyManagementRoutes(deps: ApiKeyDeps) {
  const app = new Hono<{ Variables: AppVariables }>();

  // POST /api/v1/auth/api-keys — create a new key (returns raw key ONCE)
  app.post('/', async (c) => {
    const identity = c.get('identity');
    const raw = await c.req.json().catch(() => ({}));
    const { label } = createBodySchema.parse(raw);
    const { apiKey, rawKey } = await deps.create.execute({ userId: identity.userId, label });
    return c.json(
      {
        data: {
          id: apiKey.id,
          label: apiKey.label,
          prefix: apiKey.prefix,
          createdAt: apiKey.createdAt.toISOString(),
          key: rawKey,
        },
      },
      201,
    );
  });

  // GET /api/v1/auth/api-keys — list user's keys (never returns raw key)
  app.get('/', async (c) => {
    const identity = c.get('identity');
    const keys = await deps.list.execute(identity.userId);
    return c.json({
      data: keys.map((k) => ({
        id: k.id,
        label: k.label,
        prefix: k.prefix,
        createdAt: k.createdAt.toISOString(),
        lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
        revokedAt: k.revokedAt?.toISOString() ?? null,
      })),
    });
  });

  // DELETE /api/v1/auth/api-keys/:id — revoke key
  app.delete('/:id', async (c) => {
    const identity = c.get('identity');
    await deps.revoke.execute(c.req.param('id'), identity.userId);
    return c.body(null, 204);
  });

  return app;
}

export function buildApiKeyExchangeRoutes(deps: ApiKeyDeps) {
  const app = new Hono<{ Variables: AppVariables }>();

  // POST /api/v1/auth/api-key/exchange — validate raw key, issue short JWT
  // Unauthenticated (key itself is the credential).
  app.post('/exchange', async (c) => {
    const raw = await c.req.json().catch(() => ({}));
    const { key } = exchangeBodySchema.parse(raw);
    const ip = c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ?? '0.0.0.0';
    const userAgent = c.req.header('user-agent') ?? null;
    const result = await deps.exchange.execute({ rawKey: key, ip, userAgent });
    return c.json({
      data: {
        token: result.token,
        expiresAt: result.expiresAt.toISOString(),
        user: result.user,
      },
    });
  });

  return app;
}
