import { describe, it, expect } from 'vitest';
import { inferKindFromMime } from './api.js';

describe('inferKindFromMime', () => {
  it('detects images', () => {
    expect(inferKindFromMime('image/png')).toBe('IMAGE');
    expect(inferKindFromMime('image/jpeg')).toBe('IMAGE');
  });
  it('detects markdown', () => {
    expect(inferKindFromMime('text/markdown')).toBe('MARKDOWN');
    expect(inferKindFromMime('text/x-markdown')).toBe('MARKDOWN');
  });
  it('detects code by content type', () => {
    expect(inferKindFromMime('application/json')).toBe('CODE');
    expect(inferKindFromMime('text/javascript')).toBe('CODE');
  });
  it('falls back to text for plain text', () => {
    expect(inferKindFromMime('text/plain')).toBe('TEXT');
  });
  it('falls back to document for binary types', () => {
    expect(inferKindFromMime('application/pdf')).toBe('DOCUMENT');
    expect(inferKindFromMime('application/octet-stream')).toBe('DOCUMENT');
  });
});
