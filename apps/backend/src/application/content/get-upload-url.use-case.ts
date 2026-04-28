import type { IS3Client } from '../../domain/content/ports/s3-client.js';

const UPLOAD_URL_TTL_SECONDS = 900; // 15 min

export interface UploadUrlResult {
  contentId: string;
  s3Key: string;
  uploadUrl: string;
  expiresAt: string;
}

export class GetUploadUrlUseCase {
  constructor(
    private readonly s3: IS3Client,
    private readonly bucket: string,
  ) {}

  async execute(filename: string, mimeType: string): Promise<UploadUrlResult> {
    const contentId = crypto.randomUUID();
    const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const s3Key = `content/${contentId}/${safeFilename}`;
    const uploadUrl = await this.s3.createPresignedUploadUrl(s3Key, mimeType, UPLOAD_URL_TTL_SECONDS);
    const expiresAt = new Date(Date.now() + UPLOAD_URL_TTL_SECONDS * 1000).toISOString();
    return { contentId, s3Key, uploadUrl, expiresAt };
  }
}
