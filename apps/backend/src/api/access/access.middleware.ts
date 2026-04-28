import type { MiddlewareHandler } from 'hono';
import type { IAccessChecker } from '../../domain/access/services/access-checker.js';
import type { AppVariables } from '../../app.js';
import { AccessDeniedError } from '../../domain/access/errors/index.js';

export function requireContentAccess(
  getContentId: (c: Parameters<MiddlewareHandler>[0]) => string,
  checker: IAccessChecker,
): MiddlewareHandler<{ Variables: AppVariables }> {
  return async (c, next) => {
    const identity = c.get('identity');
    const contentId = getContentId(c);
    const linkToken = c.req.query('token') ?? undefined;
    const allowed = await checker.canAccess(identity.userId, contentId, identity.role, linkToken);
    if (!allowed) throw new AccessDeniedError();
    await next();
  };
}
