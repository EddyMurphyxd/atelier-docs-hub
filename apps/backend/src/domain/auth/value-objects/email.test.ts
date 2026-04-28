import { describe, expect, it } from 'vitest';
import { Email } from './email.js';

describe('Email', () => {
  it('constructs from a valid address', () => {
    expect(Email.of('user@example.com').value).toBe('user@example.com');
  });

  it('lowercases and trims', () => {
    expect(Email.of('  USER@Example.COM  ').value).toBe('user@example.com');
  });

  it('rejects malformed addresses', () => {
    expect(() => Email.of('not-an-email')).toThrow(/Invalid email/);
    expect(() => Email.of('a@b')).toThrow(/Invalid email/);
    expect(() => Email.of('@example.com')).toThrow(/Invalid email/);
  });

  it('compares by normalized value', () => {
    expect(Email.of('a@b.co').equals(Email.of('A@B.CO'))).toBe(true);
    expect(Email.of('a@b.co').equals(Email.of('c@b.co'))).toBe(false);
  });
});
