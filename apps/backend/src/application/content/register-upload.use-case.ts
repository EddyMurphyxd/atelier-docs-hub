import { createHash } from 'node:crypto';
import type { Content, ContentKind } from '@ai-content/db';
import type { IContentRepository } from '../../domain/content/ports/content.repository.js';
import type { IS3Client } from '../../domain/content/ports/s3-client.js';
import { FileTooLargeError, InvalidContentTypeError } from '../../domain/content/errors/index.js';
import type { EnqueueAnalysisUseCase } from '../analysis/enqueue-analysis.use-case.js';
import { logger } from '../../infrastructure/logging/logger.js';

const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_BYTES ?? 20_971_520);

const ALLOWED_MIME_PREFIXES: Record<ContentKind, string[]> = {
  IMAGE: ['image/'],
  DOCUMENT: ['application/pdf', 'application/vnd.openxmlformats', 'application/msword', 'text/'],
  CODE: ['text/'],
  TEXT: ['text/'],
  MARKDOWN: ['text/'],
};

export interface RegisterUploadInput {
  contentId: string;
  s3Key: string;
  mimeType: string;
  kind: ContentKind;
  title: string;
  description?: string;
  tags?: string[];
  ownerId: string;
}

export class RegisterUploadUseCase {
  constructor(
    private readonly repo: IContentRepository,
    private readonly s3: IS3Client,
    private readonly enqueueAnalysis?: EnqueueAnalysisUseCase,
  ) {}

  async execute(input: RegisterUploadInput): Promise<Content> {
    const allowed = ALLOWED_MIME_PREFIXES[input.kind];
    if (!allowed.some((prefix) => input.mimeType.startsWith(prefix))) {
      throw new InvalidContentTypeError(
        `MIME type "${input.mimeType}" is not valid for kind "${input.kind}"`,
      );
    }

    const fileBuffer = await this.s3.getObject(input.s3Key);

    if (fileBuffer.byteLength > MAX_UPLOAD_BYTES) {
      throw new FileTooLargeError(MAX_UPLOAD_BYTES);
    }

    const checksum = createHash('sha256').update(fileBuffer).digest('hex');

    const saved = await this.repo.save({
      title: input.title,
      description: input.description ?? null,
      tags: input.tags ?? [],
      kind: input.kind,
      s3Key: input.s3Key,
      mimeType: input.mimeType,
      sizeBytes: fileBuffer.byteLength,
      checksum,
      embeddingPending: false,
      visibility: 'TEAM',
      ownerId: input.ownerId,
      publishedAt: null,
    });

    if (this.enqueueAnalysis) {
      this.enqueueAnalysis
        .execute(saved.id, saved.s3Key, saved.mimeType, saved.kind)
        .catch((err) => logger.warn({ err, contentId: saved.id }, 'analysis enqueue failed'));
    }

    return saved;
  }
}
