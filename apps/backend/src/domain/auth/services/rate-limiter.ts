import type { Clock } from '../ports/clock.js';
import { RateLimitedError } from '../errors/index.js';

export interface RateLimiterConfig {
  maxAttempts: number;
  windowSeconds: number;
}

interface Bucket {
  count: number;
  windowStart: number;
}

export class InMemoryRateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(
    private readonly config: RateLimiterConfig,
    private readonly clock: Clock,
  ) {}

  hit(key: string): void {
    const nowMs = this.clock.now().getTime();
    const windowMs = this.config.windowSeconds * 1000;
    const bucket = this.buckets.get(key);
    if (!bucket || nowMs - bucket.windowStart >= windowMs) {
      this.buckets.set(key, { count: 1, windowStart: nowMs });
      return;
    }
    bucket.count += 1;
    if (bucket.count > this.config.maxAttempts) {
      const retryAfterSeconds = Math.ceil((bucket.windowStart + windowMs - nowMs) / 1000);
      throw new RateLimitedError(Math.max(1, retryAfterSeconds));
    }
  }

  reset(key: string): void {
    this.buckets.delete(key);
  }
}
