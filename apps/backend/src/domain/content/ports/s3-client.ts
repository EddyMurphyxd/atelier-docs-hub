export interface PutObjectOptions {
  contentType: string;
  checksumSHA256: string;
  sseAlgorithm?: string;
  sizeBytes: number;
}

export interface PutObjectResult {
  versionId: string | undefined;
  etag: string;
}

export interface IS3Client {
  putObject(key: string, body: Buffer, opts: PutObjectOptions): Promise<PutObjectResult>;
  getPresignedUrl(key: string, ttlSeconds: number): Promise<string>;
  createPresignedUploadUrl(key: string, mimeType: string, ttlSeconds: number): Promise<string>;
  getObject(key: string, maxBytes?: number): Promise<Buffer>;
}
