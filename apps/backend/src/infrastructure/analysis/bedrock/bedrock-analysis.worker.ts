import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from '@aws-sdk/client-bedrock-runtime';
import type { AnalysisJobPayload } from '../../../domain/analysis/ports/analysis.queue.js';
import type { IAnalysisRepository } from '../../../domain/analysis/ports/analysis.repository.js';
import type { IS3Client } from '../../../domain/content/ports/s3-client.js';
import { logger } from '../../logging/logger.js';

const DEFAULT_MODEL_ID = 'us.anthropic.claude-sonnet-4-6';
const MAX_BYTES = 10 * 1024 * 1024; // 10MB

const SYSTEM_PROMPT =
  'Analyse this content and respond ONLY with a valid JSON object in this exact format: ' +
  '{"description":"...","tags":["..."],"suggestedTitle":"..."} ' +
  'description: 1-3 concise sentences. tags: 3-7 relevant keywords. suggestedTitle: a clear title (max 80 chars).';

interface BedrockResult {
  description: string;
  tags: string[];
  suggestedTitle: string;
}

export class BedrockAnalysisWorker {
  private readonly client: BedrockRuntimeClient;
  private readonly modelId: string;

  constructor(
    private readonly repo: IAnalysisRepository,
    private readonly s3: IS3Client,
    region: string = process.env.AWS_REGION ?? 'us-east-1',
    modelId: string = process.env.ANALYSIS_MODEL_ID ?? DEFAULT_MODEL_ID,
  ) {
    this.client = new BedrockRuntimeClient({ region });
    this.modelId = modelId;
  }

  async handle(payload: AnalysisJobPayload): Promise<void> {
    const { contentId, s3Key, mimeType, contentKind } = payload;

    try {
      await this.repo.setProcessing(contentId);
      await this.repo.incrementAttempts(contentId);

      const fileBytes = await this.fetchFromS3(s3Key, contentId);
      const result = await this.callBedrock(fileBytes, mimeType, contentKind);

      await this.repo.setComplete(contentId, result);
      logger.info({ contentId }, 'analysis complete');
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      logger.warn({ err, contentId }, 'analysis failed');
      await this.repo.setFailed(contentId, reason);
      throw err; // re-throw so pg-boss can apply retry logic
    }
  }

  private async fetchFromS3(s3Key: string, contentId: string): Promise<Buffer> {
    const obj = await this.s3.getObject(s3Key, MAX_BYTES + 1);
    const bytes = Buffer.from(obj);
    if (bytes.byteLength > MAX_BYTES) {
      logger.warn({ contentId, sizeBytes: bytes.byteLength }, 'file truncated to 10MB for Bedrock');
      return bytes.subarray(0, MAX_BYTES);
    }
    return bytes;
  }

  private async callBedrock(
    fileBytes: Buffer,
    mimeType: string,
    contentKind: string,
  ): Promise<BedrockResult> {
    const content = this.buildContentBlock(fileBytes, mimeType, contentKind);

    const body = JSON.stringify({
      anthropic_version: 'bedrock-2023-05-31',
      max_tokens: 512,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: [content] }],
    });

    const cmd = new InvokeModelCommand({
      modelId: this.modelId,
      contentType: 'application/json',
      accept: 'application/json',
      body,
    });

    const response = await this.client.send(cmd);
    const text = new TextDecoder().decode(response.body);
    const parsed = JSON.parse(text) as { content: Array<{ text: string }> };
    const rawText = parsed.content[0]?.text ?? '';

    return this.parseResult(rawText);
  }

  private buildContentBlock(
    fileBytes: Buffer,
    mimeType: string,
    contentKind: string,
  ): Record<string, unknown> {
    if (contentKind === 'IMAGE') {
      const mediaType = this.imageMediaType(mimeType);
      return {
        type: 'image',
        source: { type: 'base64', media_type: mediaType, data: fileBytes.toString('base64') },
      };
    }
    if (contentKind === 'DOCUMENT' && mimeType === 'application/pdf') {
      return {
        type: 'document',
        source: { type: 'base64', media_type: 'application/pdf', data: fileBytes.toString('base64') },
      };
    }
    // TEXT / MARKDOWN / CODE — send as plain text
    return { type: 'text', text: fileBytes.toString('utf-8') };
  }

  private imageMediaType(mimeType: string): string {
    const supported: Record<string, string> = {
      'image/jpeg': 'image/jpeg',
      'image/png': 'image/png',
      'image/gif': 'image/gif',
      'image/webp': 'image/webp',
    };
    return supported[mimeType] ?? 'image/jpeg';
  }

  private parseResult(raw: string): BedrockResult {
    try {
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        const obj = JSON.parse(match[0]) as Partial<BedrockResult>;
        return {
          description: String(obj.description ?? ''),
          tags: Array.isArray(obj.tags) ? obj.tags.map(String) : [],
          suggestedTitle: String(obj.suggestedTitle ?? ''),
        };
      }
    } catch {
      // fall through
    }
    return { description: raw.slice(0, 500), tags: [], suggestedTitle: '' };
  }
}
