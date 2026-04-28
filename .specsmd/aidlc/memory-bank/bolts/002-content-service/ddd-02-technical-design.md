---
stage: design
bolt: 002-content-service
created: 2026-04-21T16:37:00Z
---

## Technical Design: Content Service

### Architecture Pattern

Hexagonal (Ports & Adapters) — same as 001-auth-service and 003-access-service. Domain and application layers are framework-free; infrastructure adapters implement the port interfaces.

### Layer Structure

```text
┌─────────────────────────────────────────────────────────┐
│  API (Hono routes)                                      │
│  POST /api/v1/content/upload                            │
│  POST /api/v1/content/:id/publish                       │
│  GET  /api/v1/content/:id/preview                       │
│  PATCH /api/v1/content/:id                              │
│  GET  /api/v1/content/:id                               │
│  GET  /api/v1/content  (list, creator-scoped)           │
├─────────────────────────────────────────────────────────┤
│  Application (use cases)                                │
│  UploadContentUseCase                                   │
│  PublishContentUseCase                                  │
│  GetPreviewUrlUseCase                                   │
│  UpdateMetadataUseCase                                  │
│  GetContentUseCase                                      │
├─────────────────────────────────────────────────────────┤
│  Domain                                                 │
│  ContentItem entity + ContentStatus/ContentType VOs     │
│  UploadService, PublishService, PreviewService          │
│  IContentRepository, IS3Client, IAccessServiceClient   │
├─────────────────────────────────────────────────────────┤
│  Infrastructure                                         │
│  PrismaContentRepository                                │
│  AwsS3Client (AWS SDK v3 + s3-request-presigner)        │
│  InternalAccessServiceClient (direct function call)     │
│  NodeCryptoChecksumService (SHA-256 streaming)          │
└─────────────────────────────────────────────────────────┘
```

### API Design

All endpoints require `Authorization: Bearer <jwt>` (jwtMiddleware from 001-auth-service).

#### POST /api/v1/content/upload
- **Role**: CREATOR or ADMIN
- **Request**: `multipart/form-data` — fields: `file` (binary), `title` (string), `description?` (string), `tags?` (comma-separated string), `contentType` (enum: IMAGE|DOCUMENT|CODE|TEXT)
- **Response 201**:
  ```json
  {
    "id": "uuid",
    "title": "string",
    "contentType": "IMAGE",
    "status": "DRAFT",
    "checksum": "sha256hex",
    "createdAt": "ISO8601"
  }
  ```
- **Errors**: 400 (validation), 413 (file too large), 401, 403

#### POST /api/v1/content/:id/publish
- **Role**: CREATOR (own content) or ADMIN
- **Request**: empty body
- **Response 200**: full ContentItem JSON
- **Errors**: 404, 409 (already published), 401, 403

#### GET /api/v1/content/:id/preview
- **Role**: any authenticated user with access (checked via requireContentAccess middleware)
- **Request**: query param `token?` (shareable link token, optional)
- **Response 200**:
  ```json
  { "url": "https://s3.../...", "expiresAt": "ISO8601" }
  ```
- **Errors**: 403 (no access), 404

#### PATCH /api/v1/content/:id
- **Role**: CREATOR (own content) or ADMIN
- **Request**:
  ```json
  { "title?": "string", "description?": "string", "tags?": ["string"] }
  ```
- **Response 200**: updated ContentItem JSON
- **Errors**: 400, 404, 403

#### GET /api/v1/content/:id
- **Role**: any authenticated user with access
- **Response 200**: ContentItem JSON (no presigned URL — use /preview endpoint)
- **Errors**: 403, 404

#### GET /api/v1/content
- **Role**: any authenticated user
- **Query**: `cursor?` (string), `limit?` (1–100, default 20)
- **Response 200**:
  ```json
  { "items": [...], "nextCursor": "string | null" }
  ```
- **Errors**: 400

### Data Model

#### Prisma Schema addition (`packages/db/prisma/schema.prisma`)

```prisma
enum ContentType {
  IMAGE
  DOCUMENT
  CODE
  TEXT
}

enum ContentStatus {
  DRAFT
  PUBLISHED
}

model ContentItem {
  id               String        @id @default(uuid())
  title            String
  description      String?
  tags             String[]
  contentType      ContentType
  s3Key            String
  checksum         String
  creatorId        String
  status           ContentStatus @default(DRAFT)
  publishedAt      DateTime?
  embeddingPending Boolean       @default(false)
  createdAt        DateTime      @default(now())
  updatedAt        DateTime      @updatedAt

  @@index([creatorId])
  @@index([status])
}
```

#### Migration
- New file: `packages/db/prisma/migrations/20260421163700_add_content_service/migration.sql`
- Additive only: `CREATE TYPE`, `CREATE TABLE` — no breaking changes

### Security Design

- **Private S3 bucket**: No public ACL; `BlockPublicAccess` enabled; server-side encryption (SSE-S3 default, SSE-KMS configurable via `S3_SSE_ALGORITHM` env var)
- **S3 versioning**: Enabled on bucket; `putObject` returns `VersionId`; stored in ContentItem metadata (future: `s3VersionId` column in a follow-up migration)
- **Pre-signed URLs**: Generated via `@aws-sdk/s3-request-presigner` with `GetObjectCommand`; TTL controlled by `PRESIGN_TTL_SECONDS` env (default 900s); URL is returned to caller — never stored
- **Access gate on preview**: `requireContentAccess` middleware (from 003-access-service) applied to GET /preview and GET /:id before route handler executes
- **Checksum verification**: SHA-256 computed server-side during streaming upload; sent as `ChecksumSHA256` header to S3 (`x-amz-checksum-sha256`); S3 validates on receipt — mismatch aborts upload
- **File type validation**: MIME type detected server-side (first 512 bytes magic bytes check); must match declared `contentType` enum; unknown MIME types → 400
- **Max file size**: Hono body limit middleware enforced at `MAX_UPLOAD_BYTES` (default 524_288_000); returns 413
- **SSRF prevention**: S3 key is server-constructed (`content/{uuid}/{sanitizedFilename}`) — never user-supplied path

### NFR Implementation

- **Upload up to 20 MB**: File buffered in memory from Hono `parseBody()`; 20 MB covers 99th-percentile mockups (≤500 KB), documentation PDFs (≤15 MB), and presentations (≤25 MB industry cap). Buffer is small enough to hash (SHA-256) before the S3 `PutObjectCommand` call — no streaming `Transform` needed.
- **Preview URL generation < 100ms**: `getPresignedUrl` is CPU-bound signing (no network call); typical < 5ms in Node.js
- **S3 versioning for BLOB integrity**: Bucket-level versioning + per-object checksum validation on upload
- **Cursor-based pagination**: `findByCreator` uses `createdAt DESC, id` composite cursor; avoids OFFSET scan on large tables
- **Correlation ID**: Propagated from Hono `requestId` middleware; included in S3 upload via `Metadata: { correlationId }` for audit trail

### Integration Points

| Integration | Direction | Protocol | Notes |
|-------------|-----------|----------|-------|
| AWS S3 | Outbound | AWS SDK v3 PutObjectCommand / GetObjectCommand | Streaming upload; presigned GET |
| AWS SQS | Outbound (future) | AWS SDK v3 SendMessageCommand | Post-publish embedding queue (embeddingPending flag marks intent) |
| 003-access-service | Internal | Direct TypeScript function call | `grantDefaultTeamAccess(contentId, creatorId)` called inside PublishService |
| Prisma/RDS | Outbound | TCP/TLS | ContentItem persistence |

### File Structure

```text
apps/backend/src/
  domain/content/
    entities/
      content-item.ts
    value-objects/
      content-type.ts
      content-status.ts
      checksum.ts
      file-size.ts
      s3-key.ts
    services/
      upload.service.ts
      publish.service.ts
      preview.service.ts
    ports/
      content.repository.ts        (IContentRepository)
      s3-client.ts                 (IS3Client)
      access-service.client.ts     (IAccessServiceClient)
    errors/
      index.ts
  application/content/
    upload-content.use-case.ts
    publish-content.use-case.ts
    get-preview-url.use-case.ts
    update-metadata.use-case.ts
    get-content.use-case.ts
  infrastructure/content/
    repositories/
      prisma-content.repository.ts
    s3/
      aws-s3-client.ts
      local-minio-s3-client.ts     (same impl, different env config)
    crypto/
      node-crypto-checksum.service.ts
    access/
      internal-access-service.client.ts
    composition-root.ts
  api/content/
    content.routes.ts
    content.http.test.ts
```

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `AWS_REGION` | `us-east-1` | AWS region |
| `AWS_S3_BUCKET` | — | Private content bucket name |
| `AWS_ACCESS_KEY_ID` | — | AWS credentials (or instance role) |
| `AWS_SECRET_ACCESS_KEY` | — | AWS credentials |
| `S3_ENDPOINT` | — | Override endpoint (MinIO for local dev) |
| `PRESIGN_TTL_SECONDS` | `900` | Pre-signed URL lifetime in seconds |
| `MAX_UPLOAD_BYTES` | `20971520` | Max upload size (20 MB) |
| `S3_SSE_ALGORITHM` | `AES256` | SSE algorithm (`AES256` or `aws:kms`) |
