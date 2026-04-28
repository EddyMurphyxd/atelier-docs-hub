import { createPrisma } from '@ai-content/db';
import type { PrismaClient } from '@ai-content/db';
import { loadAuthConfig, type AuthConfig } from './auth-config.js';
import { systemClock } from './system-clock.js';
import { BcryptPasswordHasher } from './bcrypt-password-hasher.js';
import { JoseTokenIssuer } from './jose-token-issuer.js';
import { JoseTokenValidator } from './jose-token-validator.js';
import { PrismaUserRepository } from '../repositories/prisma-user.repository.js';
import { PrismaSessionRepository } from '../repositories/prisma-session.repository.js';
import { CredentialAuthenticator } from '../../domain/auth/services/credential-authenticator.js';
import { InMemoryRateLimiter } from '../../domain/auth/services/rate-limiter.js';
import { LoginUseCase } from '../../application/auth/login.use-case.js';
import { ValidateTokenUseCase } from '../../application/auth/validate-token.use-case.js';
import type { Clock } from '../../domain/auth/ports/clock.js';
import type { TokenIssuer } from '../../domain/auth/services/token-issuer.js';

export interface AuthDependencies {
  config: AuthConfig;
  prisma: PrismaClient;
  login: LoginUseCase;
  validateToken: ValidateTokenUseCase;
  tokenIssuer: TokenIssuer;
}

export interface AuthCompositionOptions {
  config?: AuthConfig;
  prisma?: PrismaClient;
  clock?: Clock;
}

export function composeAuth(opts: AuthCompositionOptions = {}): AuthDependencies {
  const config = opts.config ?? loadAuthConfig();
  const prisma = opts.prisma ?? createPrisma();
  const clock = opts.clock ?? systemClock;

  const hasher = new BcryptPasswordHasher();
  const validator = new JoseTokenValidator({
    issuer: config.issuer,
    publicKeyPem: config.publicKeyPem,
    jwksUri: config.jwksUri,
  });
  const issuer = new JoseTokenIssuer(
    {
      issuer: config.issuer,
      privateKeyPem: config.privateKeyPem ?? '',
      ttlSeconds: config.accessTtlSeconds,
    },
    clock,
  );
  const users = new PrismaUserRepository(prisma);
  const sessions = new PrismaSessionRepository(prisma);
  const authenticator = new CredentialAuthenticator(users, hasher);
  const rateLimiter = new InMemoryRateLimiter(
    { maxAttempts: config.rateLimit.maxAttempts, windowSeconds: config.rateLimit.windowSeconds },
    clock,
  );

  return {
    config,
    prisma,
    login: new LoginUseCase(authenticator, issuer, sessions, rateLimiter),
    validateToken: new ValidateTokenUseCase(validator),
    tokenIssuer: issuer,
  };
}
