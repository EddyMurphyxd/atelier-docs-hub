import { describe, expect, it } from 'vitest';
import { sanitizeRedirect } from './sanitize-redirect.js';

describe('sanitizeRedirect', () => {
  it('returns home for null/undefined/empty', () => {
    expect(sanitizeRedirect(null)).toBe('/');
    expect(sanitizeRedirect(undefined)).toBe('/');
    expect(sanitizeRedirect('')).toBe('/');
  });

  it('accepts a same-origin path', () => {
    expect(sanitizeRedirect('/content/abc?x=1')).toBe('/content/abc?x=1');
  });

  it('rejects protocol-relative URLs', () => {
    expect(sanitizeRedirect('//evil.com/path')).toBe('/');
  });

  it('rejects backslash-leading paths', () => {
    expect(sanitizeRedirect('/\\evil.com')).toBe('/');
  });

  it('rejects absolute external URLs', () => {
    expect(sanitizeRedirect('https://evil.com')).toBe('/');
    expect(sanitizeRedirect('http://evil.com')).toBe('/');
  });

  it('rejects paths not starting with /', () => {
    expect(sanitizeRedirect('content/abc')).toBe('/');
    expect(sanitizeRedirect('javascript:alert(1)')).toBe('/');
  });

  it('rejects oversized inputs', () => {
    expect(sanitizeRedirect('/' + 'a'.repeat(3000))).toBe('/');
  });

  it('rejects strings with NUL bytes', () => {
    expect(sanitizeRedirect('/path\0/x')).toBe('/');
  });

  it('rejects non-string inputs', () => {
    expect(sanitizeRedirect(123 as unknown as string)).toBe('/');
  });
});
