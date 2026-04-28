export class InvalidCredentialsError extends Error {
  readonly code = 'INVALID_CREDENTIALS' as const;
  constructor() {
    super('Invalid credentials');
    this.name = 'InvalidCredentialsError';
  }
}

export type TokenRejectionReason =
  | 'missing'
  | 'expired'
  | 'tampered'
  | 'wrong_issuer'
  | 'malformed';

export class TokenRejectedError extends Error {
  readonly code = 'TOKEN_REJECTED' as const;
  readonly reason: TokenRejectionReason;
  constructor(reason: TokenRejectionReason) {
    super(`Token rejected: ${reason}`);
    this.name = 'TokenRejectedError';
    this.reason = reason;
  }
}

export class RateLimitedError extends Error {
  readonly code = 'RATE_LIMITED' as const;
  readonly retryAfterSeconds: number;
  constructor(retryAfterSeconds: number) {
    super('Rate limited');
    this.name = 'RateLimitedError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class ConfigError extends Error {
  readonly code = 'CONFIG_ERROR' as const;
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}
