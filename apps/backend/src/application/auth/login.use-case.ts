import { Email } from '../../domain/auth/value-objects/email.js';
import { PlaintextPassword } from '../../domain/auth/value-objects/plaintext-password.js';
import { CredentialAuthenticator } from '../../domain/auth/services/credential-authenticator.js';
import type { TokenIssuer } from '../../domain/auth/services/token-issuer.js';
import type { SessionRepository } from '../../domain/auth/ports/session-repository.js';
import type { InMemoryRateLimiter } from '../../domain/auth/services/rate-limiter.js';
import type { Role } from '@ai-content/db';

export interface LoginInput {
  email: string;
  password: string;
  ip: string;
  userAgent: string | null;
}

export interface LoginOutput {
  token: string;
  expiresAt: Date;
  user: { id: string; email: string; role: Role };
}

export class LoginUseCase {
  constructor(
    private readonly authenticator: CredentialAuthenticator,
    private readonly issuer: TokenIssuer,
    private readonly sessions: SessionRepository,
    private readonly rateLimiter: InMemoryRateLimiter,
  ) {}

  async execute(input: LoginInput): Promise<LoginOutput> {
    this.rateLimiter.hit(input.ip);
    const email = Email.of(input.email);
    const password = PlaintextPassword.of(input.password);
    const user = await this.authenticator.authenticate(email, password);
    const issued = await this.issuer.issue(user);
    await this.sessions.create({
      userId: user.id,
      jti: issued.jti,
      issuedAt: issued.issuedAt,
      expiresAt: issued.expiresAt,
      userAgent: input.userAgent,
      ip: input.ip,
    });
    this.rateLimiter.reset(input.ip);
    return {
      token: issued.token,
      expiresAt: issued.expiresAt,
      user: { id: user.id, email: user.email, role: user.role },
    };
  }
}
