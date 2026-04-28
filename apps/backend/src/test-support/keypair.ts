import { generateKeyPairSync } from 'node:crypto';

export interface TestKeypair {
  privateKeyPem: string;
  publicKeyPem: string;
}

let cached: TestKeypair | null = null;

export function getTestKeypair(): TestKeypair {
  if (cached) return cached;
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  cached = { privateKeyPem: privateKey, publicKeyPem: publicKey };
  return cached;
}
