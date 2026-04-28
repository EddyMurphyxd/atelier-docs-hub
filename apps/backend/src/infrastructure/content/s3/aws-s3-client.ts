import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { IS3Client, PutObjectOptions, PutObjectResult } from '../../../domain/content/ports/s3-client.js';

export class AwsS3Client implements IS3Client {
  private readonly client: S3Client;

  constructor(private readonly bucket: string) {
    const accessKeyId = process.env.S3_ACCESS_KEY ?? process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.S3_SECRET_KEY ?? process.env.AWS_SECRET_ACCESS_KEY;
    const usingCustomEndpoint = !!process.env.S3_ENDPOINT;
    this.client = new S3Client({
      region: process.env.AWS_REGION ?? 'us-east-1',
      ...(usingCustomEndpoint
        ? {
            endpoint: process.env.S3_ENDPOINT,
            forcePathStyle: true,
            // MinIO does not implement AWS SDK v3's flexible-checksum trailers
            requestChecksumCalculation: 'WHEN_REQUIRED',
            responseChecksumValidation: 'WHEN_REQUIRED',
          }
        : {}),
      ...(accessKeyId && secretAccessKey
        ? { credentials: { accessKeyId, secretAccessKey } }
        : {}),
    });
  }

  async putObject(key: string, body: Buffer, opts: PutObjectOptions): Promise<PutObjectResult> {
    // Skip SSE when targeting a non-AWS endpoint (MinIO has no KMS).
    const sseAlgorithm = process.env.S3_ENDPOINT ? undefined : (opts.sseAlgorithm ?? 'AES256');
    const cmd = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: body,
      ContentType: opts.contentType,
      ContentLength: opts.sizeBytes,
      ChecksumSHA256: opts.checksumSHA256,
      ...(sseAlgorithm ? { ServerSideEncryption: sseAlgorithm as 'AES256' | 'aws:kms' } : {}),
    });

    const result = await this.client.send(cmd);
    return {
      versionId: result.VersionId,
      etag: result.ETag ?? '',
    };
  }

  async getPresignedUrl(key: string, ttlSeconds: number): Promise<string> {
    const cmd = new GetObjectCommand({ Bucket: this.bucket, Key: key });
    return getSignedUrl(this.client, cmd, { expiresIn: ttlSeconds });
  }

  async createPresignedUploadUrl(key: string, mimeType: string, ttlSeconds: number): Promise<string> {
    const cmd = new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: mimeType });
    return getSignedUrl(this.client, cmd, { expiresIn: ttlSeconds });
  }

  async getObject(key: string, maxBytes?: number): Promise<Buffer> {
    const cmd = new GetObjectCommand({ Bucket: this.bucket, Key: key });
    const result = await this.client.send(cmd);
    if (!result.Body) throw new Error(`S3 object ${key} has no body`);
    const chunks: Uint8Array[] = [];
    let total = 0;
    for await (const chunk of result.Body as AsyncIterable<Uint8Array>) {
      chunks.push(chunk);
      total += chunk.byteLength;
      if (maxBytes !== undefined && total >= maxBytes) break;
    }
    return Buffer.concat(chunks);
  }
}
