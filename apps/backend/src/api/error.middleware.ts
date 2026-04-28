import type { Context, ErrorHandler } from 'hono';
import { ZodError } from 'zod';
import {
  InvalidCredentialsError,
  RateLimitedError,
  TokenRejectedError,
} from '../domain/auth/errors/index.js';
import {
  AccessDeniedError,
  ConflictError,
  ForbiddenError,
  LinkExpiredError,
  NotFoundError,
  ValidationError,
} from '../domain/access/errors/index.js';
import {
  ContentNotFoundError,
  ContentAlreadyPublishedError,
  ContentForbiddenError,
  FileTooLargeError,
  InvalidContentTypeError,
} from '../domain/content/errors/index.js';
import {
  InvalidCursorError,
  InvalidSearchQueryError,
} from '../domain/search/errors/index.js';
import {
  ApiKeyNotFoundError,
  InvalidApiKeyError,
} from '../domain/api-key/errors/index.js';
import {
  CommentNotFoundError,
  CommentForbiddenError,
  CommentAlreadyDeletedError,
  CommentDepthExceededError,
  InvalidReactionEmojiError,
} from '../domain/interaction/errors/index.js';
import type { Logger } from '../infrastructure/logging/logger.js';

interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
}

function problem(c: Context, p: ProblemDetails) {
  return c.body(JSON.stringify(p), p.status as 400 | 401 | 429 | 500, {
    'Content-Type': 'application/problem+json',
  });
}

export function buildErrorHandler(logger: Logger): ErrorHandler {
  return (err, c) => {
    const instance = c.req.path;
    if (err instanceof ZodError) {
      const detail = err.errors
        .map((e) => `${e.path.join('.') || '(body)'}: ${e.message}`)
        .join('; ');
      return problem(c, {
        type: '/errors/validation',
        title: 'Validation Failed',
        status: 400,
        detail,
        instance,
      });
    }
    if (err instanceof InvalidCredentialsError) {
      return problem(c, {
        type: '/errors/invalid-credentials',
        title: 'Invalid credentials',
        status: 401,
        detail: 'Email or password is incorrect.',
        instance,
      });
    }
    if (err instanceof TokenRejectedError) {
      const detailMap: Record<TokenRejectedError['reason'], string> = {
        missing: 'Missing token',
        expired: 'Token expired',
        tampered: 'Token invalid',
        wrong_issuer: 'Token invalid',
        malformed: 'Token invalid',
      };
      return problem(c, {
        type: '/errors/unauthorized',
        title: 'Unauthorized',
        status: 401,
        detail: detailMap[err.reason],
        instance,
      });
    }
    if (err instanceof ValidationError) {
      return problem(c, { type: '/errors/validation', title: 'Validation Failed', status: 400, detail: err.message, instance });
    }
    if (err instanceof ConflictError) {
      return problem(c, { type: '/errors/conflict', title: 'Conflict', status: 409, detail: err.message, instance });
    }
    if (err instanceof NotFoundError) {
      return problem(c, { type: '/errors/not-found', title: 'Not Found', status: 404, detail: err.message, instance });
    }
    if (err instanceof ForbiddenError || err instanceof AccessDeniedError) {
      return problem(c, { type: '/errors/forbidden', title: 'Forbidden', status: 403, detail: err.message, instance });
    }
    if (err instanceof LinkExpiredError) {
      return problem(c, { type: '/errors/link-expired', title: 'Link Expired', status: 403, detail: err.message, instance });
    }
    if (err instanceof ContentNotFoundError) {
      return problem(c, { type: '/errors/not-found', title: 'Not Found', status: 404, detail: err.message, instance });
    }
    if (err instanceof ContentAlreadyPublishedError) {
      return problem(c, { type: '/errors/conflict', title: 'Conflict', status: 409, detail: err.message, instance });
    }
    if (err instanceof ContentForbiddenError) {
      return problem(c, { type: '/errors/forbidden', title: 'Forbidden', status: 403, detail: err.message, instance });
    }
    if (err instanceof FileTooLargeError) {
      return problem(c, { type: '/errors/payload-too-large', title: 'Payload Too Large', status: 413 as 400, detail: err.message, instance });
    }
    if (err instanceof InvalidContentTypeError) {
      return problem(c, { type: '/errors/validation', title: 'Validation Failed', status: 400, detail: err.message, instance });
    }
    if (err instanceof InvalidSearchQueryError || err instanceof InvalidCursorError) {
      return problem(c, { type: '/errors/validation', title: 'Validation Failed', status: 400, detail: err.message, instance });
    }
    if (err instanceof InvalidApiKeyError) {
      return problem(c, { type: '/errors/invalid-api-key', title: 'Unauthorized', status: 401, detail: err.message, instance });
    }
    if (err instanceof ApiKeyNotFoundError) {
      return problem(c, { type: '/errors/not-found', title: 'Not Found', status: 404, detail: err.message, instance });
    }
    if (err instanceof RateLimitedError) {
      c.header('Retry-After', String(err.retryAfterSeconds));
      return problem(c, {
        type: '/errors/rate-limited',
        title: 'Too Many Requests',
        status: 429,
        detail: `Try again in ${err.retryAfterSeconds} seconds.`,
        instance,
      });
    }
    if (err instanceof CommentNotFoundError) {
      return problem(c, { type: '/errors/not-found', title: 'Not Found', status: 404, detail: err.message, instance });
    }
    if (err instanceof CommentForbiddenError) {
      return problem(c, { type: '/errors/forbidden', title: 'Forbidden', status: 403, detail: err.message, instance });
    }
    if (err instanceof CommentAlreadyDeletedError) {
      return problem(c, { type: '/errors/conflict', title: 'Conflict', status: 409, detail: err.message, instance });
    }
    if (err instanceof CommentDepthExceededError || err instanceof InvalidReactionEmojiError) {
      return problem(c, { type: '/errors/validation', title: 'Validation Failed', status: 400, detail: err.message, instance });
    }
    logger.error({ err, path: instance }, 'unhandled error');
    return problem(c, {
      type: '/errors/internal',
      title: 'Internal Server Error',
      status: 500,
      detail: 'Internal server error',
      instance,
    });
  };
}
