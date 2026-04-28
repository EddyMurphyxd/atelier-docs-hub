import { describe, expect, it } from 'vitest';
import { PlaintextPassword } from './plaintext-password.js';

describe('PlaintextPassword', () => {
  it('accepts strings of >= 8 chars', () => {
    expect(PlaintextPassword.of('correct-horse').value).toBe('correct-horse');
  });

  it('rejects too-short strings', () => {
    expect(() => PlaintextPassword.of('short')).toThrow(/at least 8/);
  });

  it('rejects non-strings', () => {
    expect(() => PlaintextPassword.of(12345678 as unknown as string)).toThrow();
  });

  it('redacts via toJSON', () => {
    const pw = PlaintextPassword.of('correct-horse');
    expect(JSON.stringify({ password: pw })).toBe('{"password":"[REDACTED]"}');
  });

  it('redacts via toString', () => {
    expect(String(PlaintextPassword.of('correct-horse'))).toBe('[REDACTED]');
  });
});
