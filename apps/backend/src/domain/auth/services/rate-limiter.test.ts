import { describe, expect, it } from 'vitest';
import { InMemoryRateLimiter } from './rate-limiter.js';
import { RateLimitedError } from '../errors/index.js';
import type { Clock } from '../ports/clock.js';

class FakeClock implements Clock {
  constructor(private current: number) {}
  now() {
    return new Date(this.current);
  }
  advance(ms: number) {
    this.current += ms;
  }
}

describe('InMemoryRateLimiter', () => {
  it('allows up to maxAttempts within the window', () => {
    const clock = new FakeClock(0);
    const rl = new InMemoryRateLimiter({ maxAttempts: 3, windowSeconds: 60 }, clock);
    expect(() => rl.hit('1.1.1.1')).not.toThrow();
    expect(() => rl.hit('1.1.1.1')).not.toThrow();
    expect(() => rl.hit('1.1.1.1')).not.toThrow();
  });

  it('throws RateLimitedError on the (max+1)th attempt', () => {
    const clock = new FakeClock(0);
    const rl = new InMemoryRateLimiter({ maxAttempts: 3, windowSeconds: 60 }, clock);
    rl.hit('1.1.1.1');
    rl.hit('1.1.1.1');
    rl.hit('1.1.1.1');
    expect(() => rl.hit('1.1.1.1')).toThrow(RateLimitedError);
  });

  it('returns retryAfter > 0 with the error', () => {
    const clock = new FakeClock(0);
    const rl = new InMemoryRateLimiter({ maxAttempts: 1, windowSeconds: 60 }, clock);
    rl.hit('ip');
    try {
      rl.hit('ip');
      throw new Error('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(RateLimitedError);
      expect((err as RateLimitedError).retryAfterSeconds).toBeGreaterThan(0);
      expect((err as RateLimitedError).retryAfterSeconds).toBeLessThanOrEqual(60);
    }
  });

  it('resets after the window elapses', () => {
    const clock = new FakeClock(0);
    const rl = new InMemoryRateLimiter({ maxAttempts: 1, windowSeconds: 60 }, clock);
    rl.hit('ip');
    expect(() => rl.hit('ip')).toThrow();
    clock.advance(61_000);
    expect(() => rl.hit('ip')).not.toThrow();
  });

  it('explicit reset clears the bucket', () => {
    const clock = new FakeClock(0);
    const rl = new InMemoryRateLimiter({ maxAttempts: 1, windowSeconds: 60 }, clock);
    rl.hit('ip');
    rl.reset('ip');
    expect(() => rl.hit('ip')).not.toThrow();
  });

  it('isolates buckets per key', () => {
    const clock = new FakeClock(0);
    const rl = new InMemoryRateLimiter({ maxAttempts: 1, windowSeconds: 60 }, clock);
    rl.hit('a');
    expect(() => rl.hit('b')).not.toThrow();
  });
});
