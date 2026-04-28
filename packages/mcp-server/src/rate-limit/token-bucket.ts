export interface TokenBucketConfig {
  capacity: number;
  refillPerSecond: number;
  now?: () => number;
}

interface Bucket {
  tokens: number;
  lastRefillMs: number;
}

export class TokenBucketLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private readonly capacity: number;
  private readonly refillPerMs: number;
  private readonly now: () => number;

  constructor(cfg: TokenBucketConfig) {
    if (cfg.capacity <= 0) throw new Error('capacity must be > 0');
    if (cfg.refillPerSecond <= 0) throw new Error('refillPerSecond must be > 0');
    this.capacity = cfg.capacity;
    this.refillPerMs = cfg.refillPerSecond / 1000;
    this.now = cfg.now ?? (() => Date.now());
  }

  tryAcquire(key: string, cost: number = 1): boolean {
    const nowMs = this.now();
    const bucket = this.buckets.get(key);
    if (!bucket) {
      if (cost > this.capacity) return false;
      this.buckets.set(key, { tokens: this.capacity - cost, lastRefillMs: nowMs });
      return true;
    }
    const elapsed = nowMs - bucket.lastRefillMs;
    bucket.tokens = Math.min(this.capacity, bucket.tokens + elapsed * this.refillPerMs);
    bucket.lastRefillMs = nowMs;
    if (bucket.tokens < cost) return false;
    bucket.tokens -= cost;
    return true;
  }
}
