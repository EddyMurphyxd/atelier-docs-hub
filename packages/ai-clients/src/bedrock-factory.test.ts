import { afterEach, beforeEach, describe, it, expect } from 'vitest';

import { createBedrockClient } from './bedrock-factory.js';
import { deterministicEmbedding } from './bedrock-mock.js';

const ORIGINAL_ENV = { ...process.env };

describe('createBedrockClient', () => {
  beforeEach(() => {
    delete process.env.BEDROCK_MOCK;
    delete process.env.NODE_ENV;
    delete process.env.AWS_REGION;
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it('should return a mock client when mock=true is passed explicitly', async () => {
    const client = createBedrockClient({ mock: true });
    const { embedding } = await client.embed({ text: 'hello' });
    expect(embedding).toEqual(deterministicEmbedding('hello'));
  });

  it('should return a mock client when BEDROCK_MOCK=true env is set', async () => {
    process.env.BEDROCK_MOCK = 'true';
    const client = createBedrockClient();
    const { embedding } = await client.embed({ text: 'env-mock' });
    expect(embedding).toEqual(deterministicEmbedding('env-mock'));
  });

  it('should refuse to create a mock client when NODE_ENV=production', () => {
    process.env.NODE_ENV = 'production';
    expect(() => createBedrockClient({ mock: true })).toThrow(/production/);
  });

  it('should construct a real client without throwing when mock is false', () => {
    const client = createBedrockClient({ mock: false, region: 'us-east-1' });
    expect(client.embed).toBeTypeOf('function');
  });
});
