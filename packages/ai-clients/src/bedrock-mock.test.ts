import { describe, it, expect } from 'vitest';

import { EMBEDDING_DIMENSIONS } from './bedrock-factory.js';
import { createBedrockMock, deterministicEmbedding } from './bedrock-mock.js';

describe('deterministicEmbedding', () => {
  it('should return a vector with the configured dimensionality', () => {
    const v = deterministicEmbedding('hello world');
    expect(v).toHaveLength(EMBEDDING_DIMENSIONS);
  });

  it('should return byte-identical output for the same input', () => {
    const a = deterministicEmbedding('the quick brown fox');
    const b = deterministicEmbedding('the quick brown fox');
    expect(a).toEqual(b);
  });

  it('should return different vectors for different inputs', () => {
    const a = deterministicEmbedding('alpha');
    const b = deterministicEmbedding('beta');
    expect(a).not.toEqual(b);
  });

  it('should produce a unit-length vector', () => {
    const v = deterministicEmbedding('normalize me');
    const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
    expect(norm).toBeCloseTo(1, 6);
  });

  it('should produce values in the [-1, 1] range', () => {
    const v = deterministicEmbedding('range check');
    for (const x of v) {
      expect(x).toBeGreaterThanOrEqual(-1);
      expect(x).toBeLessThanOrEqual(1);
    }
  });

  it('should handle the empty string without throwing', () => {
    const v = deterministicEmbedding('');
    expect(v).toHaveLength(EMBEDDING_DIMENSIONS);
    const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
    expect(norm).toBeCloseTo(1, 6);
  });

  it('should handle multibyte / unicode input', () => {
    const v = deterministicEmbedding('héllo 🌍 こんにちは');
    expect(v).toHaveLength(EMBEDDING_DIMENSIONS);
    const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
    expect(norm).toBeCloseTo(1, 6);
  });
});

describe('createBedrockMock', () => {
  it('should expose an embed method that returns the deterministic embedding', async () => {
    const client = createBedrockMock();
    const { embedding } = await client.embed({ text: 'test input' });
    expect(embedding).toEqual(deterministicEmbedding('test input'));
  });

  it('should return the same embedding for repeated calls', async () => {
    const client = createBedrockMock();
    const a = await client.embed({ text: 'stability' });
    const b = await client.embed({ text: 'stability' });
    expect(a.embedding).toEqual(b.embedding);
  });
});
