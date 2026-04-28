---
unit: 002-content-service
intent: 001-ai-content-platform
phase: inception
status: complete
created: 2026-04-20T00:00:00.000Z
updated: 2026-04-20T00:00:00.000Z
---

# Unit Brief: Content Service

## Purpose

Handles all content lifecycle operations: upload to S3, metadata storage in RDS, publish, inline preview via pre-signed URLs, and BLOB integrity guarantees.

## Scope

### In Scope
- File upload to S3 (images, text, documents, code; up to 500MB)
- Metadata CRUD (title, description, tags, content type)
- Content publishing (triggers default team visibility via access-service)
- Inline preview via time-limited pre-signed S3 URLs
- S3 checksums + versioning for BLOB integrity
- Upload progress tracking
- Flag content for nightly embedding (FR-9)

### Out of Scope
- Access control / visibility rules → 003-access-service
- Reactions and comments → 004-interaction-service
- Search and browsing → 005-search-service
- Video/audio support → future bolt
- Download functionality → future bolt

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-1 | Upload AI-generated content with metadata; publish to team visibility | Must |
| FR-3 | Inline preview via pre-signed S3 URLs; BLOB integrity | Must |

---

## Domain Concepts

### Key Entities
| Entity | Description | Attributes |
|--------|-------------|------------|
| ContentItem | A published AI-generated artifact | id, title, description, tags, contentType, s3Key, checksum, creatorId, publishedAt, embeddingPending |
| ContentType | Enum of supported types | IMAGE, DOCUMENT, CODE, TEXT |

### Key Operations
| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| uploadContent | Upload file to S3, store metadata | file, metadata, creatorId | ContentItem |
| publishContent | Mark as published, notify access-service | contentId | updated ContentItem |
| getPreviewUrl | Generate time-limited pre-signed S3 URL | contentId, userId | presignedUrl |
| updateMetadata | Update title, tags, description | contentId, fields | updated ContentItem |

---

## Story Summary

| Metric | Count |
|--------|-------|
| Total Stories | 5 |
| Must Have | 5 |
| Should Have | 0 |
| Could Have | 0 |

### Stories

| Story ID | Title | Priority | Status |
|----------|-------|----------|--------|
| 001-upload-content | Creator uploads a content file with metadata | Must | Planned |
| 002-publish-content | Creator publishes content to team visibility | Must | Planned |
| 003-preview-content | User previews content inline via pre-signed URL | Must | Planned |
| 004-update-metadata | Creator updates content metadata | Must | Planned |
| 005-blob-integrity | S3 checksum + versioning ensures BLOB integrity | Must | Planned |

---

## Dependencies

### Depends On
| Unit | Reason |
|------|--------|
| 001-auth-service | JWT validation on all endpoints |
| 003-access-service | Publish triggers default team visibility grant |

### Depended By
| Unit | Reason |
|------|--------|
| 003-access-service | Needs contentId for grants |
| 004-interaction-service | Needs contentId for reactions/comments |
| 005-search-service | Needs content metadata for indexing |
| 006-mcp-server | publish_content, get_content, update_metadata tools |
| 007-ai-content-platform-ui | Upload, preview, detail page |

### External Dependencies
| System | Purpose | Risk |
|--------|---------|------|
| AWS S3 | File storage + pre-signed URLs | Low |
| AWS SQS | Post-upload event for async processing | Low |
| AWS RDS | Content metadata storage | Low |

---

## Technical Context

### Suggested Technology
- Hono multipart handler for file uploads
- AWS SDK v3 (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`)
- S3 server-side encryption (SSE-S3 or SSE-KMS)
- S3 versioning enabled on content bucket
- Prisma for metadata persistence

### Integration Points
| Integration | Type | Protocol |
|-------------|------|----------|
| AWS S3 | File upload/presign | AWS SDK |
| AWS SQS | Post-upload events | AWS SDK |
| 003-access-service | Publish notification | Internal function call |

### Data Storage
| Data | Type | Volume | Retention |
|------|------|--------|-----------|
| Content metadata | PostgreSQL | 100k+ rows | Permanent |
| Content files | S3 | Up to 500MB/item | Permanent + versioned |

---

## Constraints

- Max file size: 500MB (configurable via env var)
- Supported types: image (jpg, png, gif, webp), text/document (md, pdf, docx), code (any text)
- Pre-signed URLs must be time-limited (never permanent S3 public access)
- S3 bucket must be private; no public ACLs

---

## Success Criteria

### Functional
- [ ] File uploads to S3 with progress indicator
- [ ] Metadata validated before submission
- [ ] Pre-signed preview URLs work and expire correctly
- [ ] Unauthorized preview returns 403

### Non-Functional
- [ ] Upload supports files up to 500MB
- [ ] Preview URL generation < 100ms

### Quality
- [ ] Code coverage > 50%
- [ ] BLOB integrity verified via checksum on upload

---

## Bolt Suggestions

| Bolt | Type | Stories | Objective |
|------|------|---------|-----------|
| 002-content-service | ddd-construction-bolt | 001, 002, 003, 004, 005 | Full content lifecycle |
