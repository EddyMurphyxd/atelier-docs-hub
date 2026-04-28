import { randomBytes } from 'node:crypto';

export interface GeneratedApiKey {
  raw: string;
  prefix: string;
}

const KEY_PREFIX = 'acp_';
const PREFIX_LEN = 8;

export interface ApiKeyGenerator {
  generate(): GeneratedApiKey;
}

export class RandomApiKeyGenerator implements ApiKeyGenerator {
  generate(): GeneratedApiKey {
    const body = randomBytes(24).toString('base64url');
    const raw = `${KEY_PREFIX}${body}`;
    return { raw, prefix: raw.slice(0, KEY_PREFIX.length + PREFIX_LEN) };
  }
}

export function extractPrefix(raw: string): string {
  return raw.slice(0, KEY_PREFIX.length + PREFIX_LEN);
}
