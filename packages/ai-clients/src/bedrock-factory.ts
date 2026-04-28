import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from '@aws-sdk/client-bedrock-runtime';

import { createBedrockMock } from './bedrock-mock.js';

export const EMBEDDING_DIMENSIONS = 1024;
const TITAN_MODEL_ID = 'amazon.titan-embed-text-v2:0';

export interface EmbedRequest {
  text: string;
}

export interface EmbedResponse {
  embedding: number[];
}

export interface BedrockEmbedClient {
  embed(req: EmbedRequest): Promise<EmbedResponse>;
}

export interface CreateBedrockOptions {
  mock?: boolean;
  region?: string;
}

export function createBedrockClient(opts: CreateBedrockOptions = {}): BedrockEmbedClient {
  const useMock = opts.mock ?? process.env.BEDROCK_MOCK === 'true';
  if (useMock) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Bedrock mock cannot be used in production (NODE_ENV=production)');
    }
    return createBedrockMock();
  }
  return createRealBedrockClient(opts.region ?? process.env.AWS_REGION ?? 'us-east-1');
}

function createRealBedrockClient(region: string): BedrockEmbedClient {
  const client = new BedrockRuntimeClient({ region });
  return {
    async embed(req: EmbedRequest): Promise<EmbedResponse> {
      const cmd = new InvokeModelCommand({
        modelId: TITAN_MODEL_ID,
        contentType: 'application/json',
        accept: 'application/json',
        body: JSON.stringify({ inputText: req.text, dimensions: EMBEDDING_DIMENSIONS }),
      });
      const result = await client.send(cmd);
      const body = JSON.parse(new TextDecoder().decode(result.body)) as { embedding: number[] };
      return { embedding: body.embedding };
    },
  };
}
