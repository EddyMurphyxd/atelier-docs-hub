import bcrypt from 'bcryptjs';
import type { Role } from '@ai-content/db';
import type { ApiKeyRepository } from '../../domain/api-key/ports/api-key-repository.js';
import { extractPrefix } from '../../domain/api-key/services/api-key-generator.js';
import { InvalidApiKeyError } from '../../domain/api-key/errors/index.js';
import type { TokenIssuer } from '../../domain/auth/services/token-issuer.js';
import type { UserRepository } from '../../domain/auth/ports/user-repository.js';
import type { SessionRepository } from '../../domain/auth/ports/session-repository.js';
import type { Clock } from '../../domain/auth/ports/clock.js';

export interface ExchangeApiKeyInput {
  rawKey: string;
  ip: string;
  userAgent: string | null;
}

export interface ExchangeApiKeyOutput {
  token: string;
  expiresAt: Date;
  user: { id: string; email: string; role: Role };
}

// Dummy hash compared against when no candidate key matches. Prevents a timing
// signal distinguishing "prefix not found" from "prefix found but wrong key".
const DUMMY_HASH = '$2b$10$abcdefghijklmnopqrstuuW8B0bC0HyzNX5zP3a3yVhTuZ5o6c5yC';

export class ExchangeApiKeyUseCase {
  constructor(
    private readonly keys: ApiKeyRepository,
    private readonly users: UserRepository,
    private readonly issuer: TokenIssuer,
    private readonly sessions: SessionRepository,
    private readonly clock: Clock,
  ) {}

  async execute(input: ExchangeApiKeyInput): Promise<ExchangeApiKeyOutput> {
    const prefix = extractPrefix(input.rawKey);
    const candidates = await this.keys.findActiveByPrefix(prefix);

    let matched = null as Awaited<ReturnType<ApiKeyRepository['findActiveByPrefix']>>[number] | null;
    for (const candidate of candidates) {
      const ok = await bcrypt.compare(input.rawKey, candidate.hash);
      if (ok && !candidate.revokedAt) {
        matched = candidate;
        break;
      }
    }
    if (!matched) {
      await bcrypt.compare(input.rawKey, DUMMY_HASH);
      throw new InvalidApiKeyError();
    }

    const user = await this.users.findActiveById(matched.userId);
    if (!user) {
      throw new InvalidApiKeyError();
    }

    const issued = await this.issuer.issue(user);
    await this.sessions.create({
      userId: user.id,
      jti: issued.jti,
      issuedAt: issued.issuedAt,
      expiresAt: issued.expiresAt,
      userAgent: input.userAgent,
      ip: input.ip,
    });
    await this.keys.markUsed(matched.id, this.clock.now());

    return {
      token: issued.token,
      expiresAt: issued.expiresAt,
      user: { id: user.id, email: user.email, role: user.role },
    };
  }
}
