import type { PrismaClient } from '@ai-content/db';
import { RandomApiKeyGenerator } from '../../domain/api-key/services/api-key-generator.js';
import { PrismaApiKeyRepository } from './prisma-api-key.repository.js';
import { CreateApiKeyUseCase } from '../../application/api-key/create-api-key.use-case.js';
import { ListApiKeysUseCase } from '../../application/api-key/list-api-keys.use-case.js';
import { RevokeApiKeyUseCase } from '../../application/api-key/revoke-api-key.use-case.js';
import { ExchangeApiKeyUseCase } from '../../application/api-key/exchange-api-key.use-case.js';
import type { TokenIssuer } from '../../domain/auth/services/token-issuer.js';
import type { UserRepository } from '../../domain/auth/ports/user-repository.js';
import type { SessionRepository } from '../../domain/auth/ports/session-repository.js';
import type { Clock } from '../../domain/auth/ports/clock.js';
import { systemClock } from '../auth/system-clock.js';
import { PrismaUserRepository } from '../repositories/prisma-user.repository.js';
import { PrismaSessionRepository } from '../repositories/prisma-session.repository.js';

export interface ApiKeyDeps {
  create: CreateApiKeyUseCase;
  list: ListApiKeysUseCase;
  revoke: RevokeApiKeyUseCase;
  exchange: ExchangeApiKeyUseCase;
}

export interface ComposeApiKeyOptions {
  prisma: PrismaClient;
  issuer: TokenIssuer;
  users?: UserRepository;
  sessions?: SessionRepository;
  clock?: Clock;
}

export function composeApiKey(opts: ComposeApiKeyOptions): ApiKeyDeps {
  const clock = opts.clock ?? systemClock;
  const repo = new PrismaApiKeyRepository(opts.prisma);
  const users = opts.users ?? new PrismaUserRepository(opts.prisma);
  const sessions = opts.sessions ?? new PrismaSessionRepository(opts.prisma);
  const generator = new RandomApiKeyGenerator();
  return {
    create: new CreateApiKeyUseCase(repo, generator),
    list: new ListApiKeysUseCase(repo),
    revoke: new RevokeApiKeyUseCase(repo, clock),
    exchange: new ExchangeApiKeyUseCase(repo, users, opts.issuer, sessions, clock),
  };
}
