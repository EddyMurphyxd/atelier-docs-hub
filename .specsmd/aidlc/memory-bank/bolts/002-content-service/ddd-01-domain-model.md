---
stage: model
bolt: 002-content-service
created: 2026-04-21T16:30:00Z
---

## Static Model: Content Service

### Entities

- **ContentItem**: Core entity representing an AI-generated artifact stored in S3 and catalogued in RDS.
  - Properties: `id` (UUID), `title` (string), `description` (string?), `tags` (string[]), `contentType` (ContentType), `s3Key` (string), `checksum` (string), `creatorId` (UUID), `status` (ContentStatus), `publishedAt` (Date?), `embeddingPending` (boolean), `createdAt` (Date), `updatedAt` (Date)
  - Business Rules:
    - Only `CREATOR` or `ADMIN` role may create or update a ContentItem
    - A ContentItem transitions from `DRAFT` → `PUBLISHED` exactly once (no unpublish)
    - `checksum` must be set at upload time and must match the stored S3 object's ETag or computed SHA-256
    - `s3Key` is immutable once set — a new upload creates a new ContentItem
    - `embeddingPending` is set to `true` on publish for downstream indexing (FR-9)
    - `tags` max 20 items, each tag ≤ 50 characters

### Value Objects

- **ContentType**: Enum of supported MIME-type categories
  - Values: `IMAGE` | `DOCUMENT` | `CODE` | `TEXT`
  - Constraints: Must match the actual file MIME type detected at upload; immutable after creation

- **ContentStatus**: Lifecycle state machine
  - Values: `DRAFT` | `PUBLISHED`
  - Constraints: Transition only `DRAFT → PUBLISHED`; no reversal

- **Checksum**: SHA-256 hex digest of the raw file bytes
  - Format: 64 lower-case hex characters
  - Constraints: Computed server-side before upload to S3; stored in metadata; re-verified on access if `VERIFY_CHECKSUM=true`

- **PresignedUrlResult**: Ephemeral value produced by the preview operation
  - Properties: `url` (string), `expiresAt` (Date)
  - Constraints: URL is valid for a bounded window (`PRESIGN_TTL_SECONDS` env var, default 900); never stored; generated on each request

- **FileSize**: Validated file size in bytes
  - Constraints: `1 byte ≤ size ≤ MAX_UPLOAD_BYTES` (env, default 20 MB = 20_971_520)
  - Rationale: 20 MB covers 99th-percentile for mockups (≤500 KB), PDFs (≤15 MB), and presentations (≤25 MB industry cap)

- **S3Key**: Opaque string path within the private S3 bucket
  - Format: `content/{contentId}/{filename}` (deterministic, collision-free)
  - Constraints: Must not contain public ACL; bucket must be private

- **ContentMetadataUpdate**: DTO value object for partial metadata edits
  - Fields (all optional): `title`, `description`, `tags`
  - Constraints: At least one field must be present; same field-level rules as ContentItem

### Aggregates

- **ContentItem Aggregate** (Aggregate Root: `ContentItem`)
  - Members: ContentItem (root), Checksum (embedded VO), S3Key (embedded VO)
  - Invariants:
    1. Cannot publish if `status !== DRAFT`
    2. Cannot change `s3Key` after creation
    3. `checksum` must be provided on creation; may not be nulled out
    4. Only creator or admin may mutate the aggregate

### Domain Events

- **ContentUploaded**: Triggered when a file is successfully stored in S3 and metadata persisted
  - Payload: `contentId`, `creatorId`, `s3Key`, `checksum`, `contentType`, `fileSizeBytes`
  - Consumer: (future) audit log; SQS post-upload queue (FR-9 embedding pipeline)

- **ContentPublished**: Triggered when `status` transitions to `PUBLISHED`
  - Payload: `contentId`, `creatorId`, `publishedAt`
  - Consumer: 003-access-service (default team visibility grant); search indexer flag

- **ContentMetadataUpdated**: Triggered when title/description/tags are changed
  - Payload: `contentId`, `changedFields`, `updatedAt`
  - Consumer: (future) search re-index

### Domain Services

- **UploadService**: Orchestrates multipart upload → S3 put → checksum computation → metadata save
  - Operations: `upload(file, metadata, creatorId) → ContentItem`
  - Dependencies: `IS3Client` (port), `IContentRepository` (port)
  - Notes: Streams file to S3; computes SHA-256 checksum server-side during streaming; sets `s3Key`; does not exceed memory limit for large files

- **PublishService**: Transitions status, emits ContentPublished, triggers access-service default-team grant
  - Operations: `publish(contentId, requesterId) → ContentItem`
  - Dependencies: `IContentRepository`, `IAccessServiceClient` (port)
  - Notes: Guards idempotency (already-published returns current item without error, or throws `AlreadyPublishedError`)

- **PreviewService**: Generates a short-lived pre-signed S3 URL for inline preview
  - Operations: `getPreviewUrl(contentId, requesterId) → PresignedUrlResult`
  - Dependencies: `IContentRepository`, `IS3Client`, `IAccessChecker` (re-used from 003-access-service)
  - Notes: Does not expose the raw S3 key; checks access before presigning

### Repository Interfaces

- **IContentRepository**
  - Entity: `ContentItem`
  - Methods:
    - `save(item: ContentItem): Promise<ContentItem>` — insert or update
    - `findById(id: string): Promise<ContentItem | null>`
    - `findByCreator(creatorId: string, cursor?: string, limit?: number): Promise<{ items: ContentItem[]; nextCursor: string | null }>`
    - `update(id: string, patch: Partial<ContentItem>): Promise<ContentItem>`

- **IS3Client** (port)
  - Methods:
    - `putObject(key: string, body: NodeJS.ReadableStream, opts: { contentType: string; checksumSHA256: string; sseAlgorithm?: string }): Promise<{ versionId: string; etag: string }>`
    - `getPresignedUrl(key: string, ttlSeconds: number): Promise<string>`
    - `deleteObject(key: string): Promise<void>` (future use)

- **IAccessServiceClient** (port — internal call to 003-access-service)
  - Methods:
    - `grantDefaultTeamAccess(contentId: string, creatorId: string): Promise<void>`

### Ubiquitous Language

| Term | Definition |
|------|-----------|
| ContentItem | A single AI-generated artifact (file + metadata) managed by the platform |
| Upload | The act of streaming a file to S3 and persisting its metadata in DRAFT state |
| Publish | Transitioning a DRAFT ContentItem to PUBLISHED, making it visible to the creator's teams |
| Preview | Generating a time-limited pre-signed S3 URL for inline display without exposing the raw S3 key |
| Checksum | Server-computed SHA-256 hex digest of the raw file bytes, stored for BLOB integrity verification |
| S3Key | The private path within the S3 bucket where a content file is stored |
| EmbeddingPending | A flag set on publish indicating the item needs to be processed by the embedding pipeline |
| PresignedUrl | A time-limited, signature-authenticated URL granting temporary read access to a private S3 object |
| ContentType | The platform's classification of content (IMAGE, DOCUMENT, CODE, TEXT), not the MIME type verbatim |
| DRAFT | Initial lifecycle state after upload; not yet visible to other users |
| PUBLISHED | Final lifecycle state after creator explicitly publishes; triggers team visibility |
| Default Team Visibility | Automatic access grant to all of the creator's teams upon publish, implemented by 003-access-service |
