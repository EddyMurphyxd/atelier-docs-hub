import type { MiddlewareHandler } from 'hono';
import type { Identity } from '@ai-content/auth-shared';
import type { ValidateTokenUseCase } from '../../application/auth/validate-token.use-case.js';
import { TokenRejectedError } from '../../domain/auth/errors/index.js';
import { ForbiddenError } from '../../domain/access/errors/index.js';

const BEARER_RE = /^Bearer\s+(.+)$/i;

export interface JwtMiddlewareDeps {
  validateToken: ValidateTokenUseCase;
}

export function jwtMiddleware(deps: JwtMiddlewareDeps): MiddlewareHandler {
  return async (c, next) => {
    const header = c.req.header('Authorization');
    if (!header) {
      throw new TokenRejectedError('missing');
    }
    const match = BEARER_RE.exec(header);
    if (!match || !match[1]) {
      throw new TokenRejectedError('malformed');
    }
    const claims = await deps.validateToken.execute(match[1]);
    const identity: Identity = {
      userId: claims.sub,
      role: claims.role as Identity['role'],
      jti: claims.jti,
    };
    c.set('identity', identity);
    await next();
  };
}

export function requireRole(...allowed: Identity['role'][]): MiddlewareHandler {
  return async (c, next) => {
    const identity = c.get('identity') as Identity | undefined;
    if (!identity) throw new TokenRejectedError('missing');
    if (!allowed.includes(identity.role)) throw new ForbiddenError('Insufficient role');
    await next();
  };
}
