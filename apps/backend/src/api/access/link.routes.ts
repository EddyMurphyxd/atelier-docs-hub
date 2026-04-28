import { Hono } from 'hono';
import { sanitizeRedirect } from '@ai-content/auth-shared';
import type { ShareableLinkRepository } from '../../domain/access/ports/shareable-link.repository.js';
import type { CryptoService } from '../../domain/access/ports/crypto.port.js';
import type { AppVariables } from '../../app.js';
import { LinkExpiredError } from '../../domain/access/errors/index.js';

export interface LinkRoutesDeps {
  links: ShareableLinkRepository;
  crypto: CryptoService;
  frontendBase: string;
}

export function buildLinkRoutes(deps: LinkRoutesDeps): Hono<{ Variables: AppVariables }> {
  const app = new Hono<{ Variables: AppVariables }>();

  // JSON resolve — SPA calls this to avoid cross-origin redirect stripping auth headers
  app.get('/:token/resolve', async (c) => {
    const { token } = c.req.param();
    const identity = c.get('identity' as never) as AppVariables['identity'] | undefined;

    if (!identity) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const tokenHash = deps.crypto.sha256hex(token);
    const link = await deps.links.findByTokenHash(tokenHash);
    if (!link || link.revokedAt || link.expiresAt <= new Date()) {
      throw new LinkExpiredError();
    }

    return c.json({ data: { contentId: link.contentId } });
  });

  app.get('/:token', async (c) => {
    const { token } = c.req.param();
    const identity = c.get('identity' as never) as AppVariables['identity'] | undefined;

    if (!identity) {
      const next = sanitizeRedirect(`/s/${token}`);
      return c.redirect(`${deps.frontendBase}/login?next=${encodeURIComponent(next)}`);
    }

    const tokenHash = deps.crypto.sha256hex(token);
    const link = await deps.links.findByTokenHash(tokenHash);
    if (!link || link.revokedAt || link.expiresAt <= new Date()) {
      throw new LinkExpiredError();
    }

    return c.redirect(`${deps.frontendBase}/content/${link.contentId}`);
  });

  return app;
}
