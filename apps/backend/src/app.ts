import { Hono } from 'hono';
import { z } from 'zod';
import { jwtMiddleware } from './api/auth/jwt.middleware.js';
import { buildErrorHandler } from './api/error.middleware.js';
import { composeAuth, type AuthDependencies } from './infrastructure/auth/composition-root.js';
import { buildAdminRoutes } from './api/access/admin.routes.js';
import { buildGrantRoutes } from './api/access/grant.routes.js';
import { buildLinkRoutes } from './api/access/link.routes.js';
import { buildContentRoutes } from './api/content/content.routes.js';
import { buildSearchRoutes } from './api/search/search.routes.js';
import { buildConversationalSearchRoutes } from './api/search/conversational-search.routes.js';
import { buildReactionRoutes } from './api/interaction/reaction.routes.js';
import { buildCommentRoutes } from './api/interaction/comment.routes.js';
import { buildAnalysisRoutes } from './api/analysis/analysis.routes.js';
import {
  buildApiKeyExchangeRoutes,
  buildApiKeyManagementRoutes,
} from './api/api-key/api-key.routes.js';
import { logger } from './infrastructure/logging/logger.js';
import type { Identity } from '@ai-content/auth-shared';
import type { LoginUseCase } from './application/auth/login.use-case.js';
import type { AccessDeps } from './infrastructure/access/composition-root.js';
import type { ContentDeps } from './infrastructure/content/composition-root.js';
import type { SearchDeps } from './infrastructure/search/composition-root.js';
import type { ApiKeyDeps } from './infrastructure/api-key/composition-root.js';
import type { InteractionDeps } from './infrastructure/interaction/composition-root.js';
import type { GetAnalysisUseCase } from './application/analysis/get-analysis.use-case.js';

export type AppVariables = { identity: Identity };

const loginBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

function mountLoginRoute(app: Hono<{ Variables: AppVariables }>, login: LoginUseCase) {
  app.post('/api/v1/auth/login', async (c) => {
    const raw = await c.req.json().catch(() => ({}));
    const parsed = loginBodySchema.parse(raw);
    const ip = c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ?? '0.0.0.0';
    const userAgent = c.req.header('user-agent') ?? null;
    const result = await login.execute({ email: parsed.email, password: parsed.password, ip, userAgent });
    return c.json({
      data: {
        token: result.token,
        expiresAt: result.expiresAt.toISOString(),
        user: result.user,
      },
    });
  });
}

export function buildApp(
  deps?: AuthDependencies,
  access?: AccessDeps,
  content?: ContentDeps,
  search?: SearchDeps,
  apiKey?: ApiKeyDeps,
  interaction?: InteractionDeps,
  getAnalysis?: GetAnalysisUseCase,
): Hono<{ Variables: AppVariables }> {
  const auth = deps ?? composeAuth();
  const app = new Hono<{ Variables: AppVariables }>();
  app.onError(buildErrorHandler(logger));

  app.get('/health', (c) => c.json({ data: { status: 'ok' } }));

  mountLoginRoute(app, auth.login);

  // API-key → JWT exchange must NOT require a JWT (the key IS the credential).
  // Mount before the JWT middleware.
  if (apiKey) {
    app.route('/api/v1/auth/api-key', buildApiKeyExchangeRoutes(apiKey));
  }

  app.use('/api/v1/*', jwtMiddleware({ validateToken: auth.validateToken }));
  app.get('/api/v1/me', (c) => {
    const identity = c.get('identity');
    return c.json({ data: { userId: identity.userId, role: identity.role } });
  });

  if (access) {
    app.route('/api/v1/admin', buildAdminRoutes(access.admin));
    // Optional JWT for share-link routes — identity may be absent (anonymous access)
    app.use('/s/*', async (c, next) => {
      const header = c.req.header('Authorization');
      if (header) {
        const match = /^Bearer\s+(.+)$/i.exec(header);
        if (match?.[1]) {
          try {
            const claims = await auth.validateToken.execute(match[1]);
            c.set('identity', { userId: claims.sub, role: claims.role as never, jti: claims.jti });
          } catch {
            // invalid token — treat as anonymous
          }
        }
      }
      await next();
    });
    app.route('/s', buildLinkRoutes(access.links));
  }

  // Mount order is load-bearing (see ADR-003): search routes register
  // GET / and GET /search before content routes register GET /:id, so the
  // `/search` literal does not get shadowed by the `:id` wildcard.
  if (search) {
    app.route('/api/v1/content', buildSearchRoutes(search.routes));
    app.route('/api/v1/search', buildConversationalSearchRoutes(search.conversationalRoutes));
  }

  // Mount analysis before content for the same reason — `/:id/analysis` is a
  // more specific match than `/:id` but Hono resolves by registration order.
  if (getAnalysis) {
    app.route('/api/v1/content', buildAnalysisRoutes(getAnalysis));
  }

  if (content) {
    app.route('/api/v1/content', buildContentRoutes(content.routes));
  }

  if (interaction && access) {
    app.route('/api/v1/content', buildReactionRoutes(interaction.reactions, access.checker));
    app.route('/api/v1/content', buildCommentRoutes(interaction.comments, access.checker));
  }

  if (access) {
    app.route('/api/v1/content', buildGrantRoutes(access.grants));
  }

  if (apiKey) {
    app.route('/api/v1/auth/api-keys', buildApiKeyManagementRoutes(apiKey));
  }

  return app;
}
