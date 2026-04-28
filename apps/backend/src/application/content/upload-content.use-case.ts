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

export interface UploadContentInput {
  file: Buffer;
  filename: string;
  mimeType: string;
  kind: ContentKind;
  title: string;
  description?: string;
  tags?: string[];
  ownerId: string;
}

export class UploadContentUseCase {
  constructor(
    private readonly repo: IContentRepository,
    private readonly s3: IS3Client,
    private readonly s3Bucket: string,
    private readonly sseAlgorithm: string,
    private readonly enqueueAnalysis?: EnqueueAnalysisUseCase,
  ) {}

  async execute(input: UploadContentInput): Promise<Content> {
    if (input.file.byteLength > MAX_UPLOAD_BYTES) {
      throw new FileTooLargeError(MAX_UPLOAD_BYTES);
    }

    const allowed = ALLOWED_MIME_PREFIXES[input.kind];
    const mimeOk = allowed.some((prefix) => input.mimeType.startsWith(prefix));
    if (!mimeOk) {
      throw new InvalidContentTypeError(
        `MIME type "${input.mimeType}" is not valid for kind "${input.kind}"`,
      );
    }

    const checksum = createHash('sha256').update(input.file).digest('hex');
    const contentId = crypto.randomUUID();
    const safeFilename = input.filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const s3Key = `content/${contentId}/${safeFilename}`;

    await this.s3.putObject(s3Key, input.file, {
      contentType: input.mimeType,
      checksumSHA256: Buffer.from(checksum, 'hex').toString('base64'),
      sseAlgorithm: this.sseAlgorithm,
      sizeBytes: input.file.byteLength,
    });

    const saved = await this.repo.save({
      title: input.title,
      description: input.description ?? null,
      tags: input.tags ?? [],
      kind: input.kind,
      s3Key,
      mimeType: input.mimeType,
      sizeBytes: input.file.byteLength,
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
