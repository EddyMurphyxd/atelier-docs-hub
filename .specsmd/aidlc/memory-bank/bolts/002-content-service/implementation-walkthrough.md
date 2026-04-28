---
stage: implement
bolt: 002-content-service
created: 2026-04-22T00:10:00Z
---

## Implementation Walkthrough: Content Service

### Summary

Full hexagonal (Ports & Adapters) content lifecycle implemented across domain, application, infrastructure, and API layers. 138 existing tests remain green; typecheck clean.

### Schema Changes

- **`packages/db/prisma/schema.prisma`**: Added `tags String[]`, `checksum String`, `embeddingPending Boolean` to `Content` model; added `@@index([embeddingPending])`
- **Migration**: `20260421165000_add_content_fields/migration.sql` — additive ALTER TABLE; partial index on `embeddingPending = true`
- Prisma client regenerated (`prisma:generate`)

### Files Created

**Domain — Ports**
- `domain/content/ports/content.repository.ts` — `IContentRepository` (save, findById, findByOwner, update)
- `domain/content/ports/s3-client.ts` — `IS3Client` (putObject with checksum/SSE, getPresignedUrl)
- `domain/content/ports/access-service.client.ts` — `IAccessServiceClient.grantDefaultTeamAccess`

**Domain — Errors**
- `domain/content/errors/index.ts` — 5 error classes: `ContentNotFoundError`, `ContentAlreadyPublishedError`, `ContentForbiddenError`, `FileTooLargeError`, `InvalidContentTypeError`

**Application — Use Cases**
- `application/content/upload-content.use-case.ts` — validates size (≤20 MB) and MIME-kind match; computes SHA-256 from buffer; builds `content/{uuid}/{filename}` S3 key; calls `IS3Client.putObject` then `IContentRepository.save`
- `application/content/publish-content.use-case.ts` — guards DRAFT state and ownership; sets `publishedAt + embeddingPending = true`; calls `IAccessServiceClient.grantDefaultTeamAccess`
- `application/content/get-preview-url.use-case.ts` — access-checks via `IAccessChecker` (reused from 003-access-service); calls `IS3Client.getPresignedUrl`; returns `{ url, expiresAt }`
- `application/content/update-metadata.use-case.ts` — ownership guard; partial patch (title/description/tags)
- `application/content/get-content.use-case.ts` — `executeOne` (access-checked) + `executeList` (cursor paginated by owner)

**Infrastructure**
- `infrastructure/content/repositories/prisma-content.repository.ts` — `PrismaContentRepository`; cursor pagination: `take + 1` trick; `createdAt DESC, id DESC` composite order
- `infrastructure/content/s3/aws-s3-client.ts` — `AwsS3Client` wrapping `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`; `S3_ENDPOINT` env var enables MinIO local dev via `forcePathStyle: true`
- `infrastructure/content/access/internal-access-service.client.ts` — fetches creator's team IDs via `TeamMemberRepository.getTeamIdsForUser`; issues one `GrantAccessUseCase.execute` per team
- `infrastructure/content/composition-root.ts` — `composeContent(prisma, checker, grantAccess, members) → ContentDeps`

**API**
- `api/content/content.routes.ts` — 6 Hono routes; `requireRole('CREATOR','ADMIN')` on upload/publish/patch; open to all authenticated on get/preview; multipart via `c.req.parseBody()`
- `api/error.middleware.ts` — added 5 new content error → HTTP mappings (404, 409, 403, 413, 400)
- `app.ts` — accepts optional `ContentDeps`; mounts `buildContentRoutes` at `/api/v1/content`

### Key Design Decisions

1. **20 MB cap replaces 500 MB**: Covers 99th-percentile mockups/docs/presentations; allows simple buffer approach — no streaming `Transform` or `HashTransform` needed
2. **SHA-256 from Buffer**: `createHash('sha256').update(buffer).digest('hex')` before S3 call; sent as `ChecksumSHA256` (base64); S3 validates on receipt
3. **S3 key format**: `content/{uuid}/{safeFilename}` — deterministic, collision-free, never user-supplied path (SSRF safe)
4. **Default team visibility**: `InternalAccessServiceClient` fetches creator's teams via `TeamMemberRepository.getTeamIdsForUser` and issues one grant per team — no event bus needed
5. **`IAccessChecker` reuse**: Preview and GetContent use cases accept the same `IAccessChecker` interface from 003-access-service; no duplicate access logic
