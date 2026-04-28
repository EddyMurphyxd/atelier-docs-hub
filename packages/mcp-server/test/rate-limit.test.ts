import { describe, expect, it } from 'vitest';
import { TokenBucketLimiter } from '../src/rate-limit/token-bucket.js';

describe('TokenBucketLimiter', () => {
  it('allows up to capacity immediately, then denies', () => {
    let now = 1_000;
    const limiter = new TokenBucketLimiter({ capacity: 3, refillPerSecond: 1, now: () => now });
    expect(limiter.tryAcquire('k')).toBe(true);
    expect(limiter.tryAcquire('k')).toBe(true);
    expect(limiter.tryAcquire('k')).toBe(true);
    expect(limiter.tryAcquire('k')).toBe(false);
  });

  it('refills over time', () => {
    let now = 0;
    const limiter = new TokenBucketLimiter({ capacity: 2, refillPerSecond: 1, now: () => now });
    limiter.tryAcquire('k');
    limiter.tryAcquire('k');
    expect(limiter.tryAcquire('k')).toBe(false);
    now = 1_500; // 1.5 tokens regenerated → 1 whole token available
    expect(limiter.tryAcquire('k')).toBe(true);
    expect(limiter.tryAcquire('k')).toBe(false);
  });

  it('keys buckets independently', () => {
    let now = 0;
    const limiter = new TokenBucketLimiter({ capacity: 1, refillPerSecond: 1, now: () => now });
    expect(limiter.tryAcquire('a')).toBe(true);
    expect(limiter.tryAcquire('a')).toBe(false);
    expect(limiter.tryAcquire('b')).toBe(true);
  });

  it('rejects invalid config', () => {
    expect(() => new TokenBucketLimiter({ capacity: 0, refillPerSecond: 1 })).toThrow();
    expect(() => new TokenBucketLimiter({ capacity: 1, refillPerSecond: 0 })).toThrow();
  });
});
