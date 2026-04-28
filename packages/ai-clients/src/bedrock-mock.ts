import { createHash } from 'node:crypto';

import {
  EMBEDDING_DIMENSIONS,
  type BedrockEmbedClient,
  type EmbedRequest,
  type EmbedResponse,
} from './bedrock-factory.js';

export function createBedrockMock(): BedrockEmbedClient {
  return {
    async embed(req: EmbedRequest): Promise<EmbedResponse> {
      return { embedding: deterministicEmbedding(req.text) };
    },
  };
}

export function deterministicEmbedding(text: string): number[] {
  const seed = sha256Seed(text);
  const rng = xoshiro128ss(seed);
  const raw = new Array<number>(EMBEDDING_DIMENSIONS);
  for (let i = 0; i < EMBEDDING_DIMENSIONS; i++) {
    raw[i] = rng() * 2 - 1;
  }
  return normalize(raw);
}

function sha256Seed(text: string): [number, number, number, number] {
  const buf = createHash('sha256').update(text, 'utf8').digest();
  return [buf.readUInt32BE(0), buf.readUInt32BE(4), buf.readUInt32BE(8), buf.readUInt32BE(12)];
}

function xoshiro128ss(seed: [number, number, number, number]): () => number {
  let [a, b, c, d] = seed;
  if ((a | b | c | d) === 0) {
    a = 1;
  }
  return () => {
    const t = (b << 9) >>> 0;
    let r = Math.imul(b, 5);
    r = ((r << 7) | (r >>> 25)) >>> 0;
    r = Math.imul(r, 9) >>> 0;
    c = (c ^ a) >>> 0;
    d = (d ^ b) >>> 0;
    b = (b ^ c) >>> 0;
    a = (a ^ d) >>> 0;
    c = (c ^ t) >>> 0;
    d = ((d << 11) | (d >>> 21)) >>> 0;
    return r / 0x100000000;
  };
}

function normalize(v: number[]): number[] {
  let sum = 0;
  for (const x of v) sum += x * x;
  const norm = Math.sqrt(sum) || 1;
  return v.map((x) => x / norm);
}
