import { describe, it, expect } from 'vitest';
import { resolveExpiry } from './expiry-preset.js';

const now = new Date('2026-04-21T12:00:00Z');

describe('resolveExpiry', () => {
  it('resolves 1h preset to now + 1 hour', () => {
    const result = resolveExpiry('1h', undefined, now);
    expect(result.getTime()).toBe(now.getTime() + 60 * 60 * 1000);
  });

  it('resolves 24h preset', () => {
    const result = resolveExpiry('24h', undefined, now);
    expect(result.getTime()).toBe(now.getTime() + 24 * 60 * 60 * 1000);
  });

  it('resolves 7d preset', () => {
    const result = resolveExpiry('7d', undefined, now);
    expect(result.getTime()).toBe(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  });

  it('resolves custom preset with explicit future date', () => {
    const custom = new Date('2026-05-01T00:00:00Z');
    const result = resolveExpiry('custom', custom, now);
    expect(result).toBe(custom);
  });

  it('throws when custom preset has no date', () => {
    expect(() => resolveExpiry('custom', undefined, now)).toThrow('Custom expiry requires an explicit date');
  });

  it('throws when custom date is in the past', () => {
    const past = new Date('2026-04-20T00:00:00Z');
    expect(() => resolveExpiry('custom', past, now)).toThrow('Expiry must be in the future');
  });

  it('throws when custom date equals now', () => {
    expect(() => resolveExpiry('custom', now, now)).toThrow('Expiry must be in the future');
  });
});
