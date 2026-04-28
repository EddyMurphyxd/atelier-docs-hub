---
id: 001-upload-content
unit: 002-content-service
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 002-content-service
implemented: true
---

# Story: 001-upload-content

## User Story

**As a** Creator
**I want** to upload an AI-generated content file with metadata
**So that** it is stored securely and ready to be published

## Acceptance Criteria

- [ ] **Given** I select a supported file (image/document/code) and fill metadata, **When** I submit, **Then** the file is uploaded to S3 and metadata saved in RDS
- [ ] **Given** I upload a file, **When** the upload is in progress, **Then** I see a progress indicator
- [ ] **Given** I submit without a required metadata field (title), **When** validation runs, **Then** I see an error and no upload occurs
- [ ] **Given** I upload a file > 500MB, **When** the upload starts, **Then** I see a "File too large" error
- [ ] **Given** a successful upload, **When** complete, **Then** content is flagged `embeddingPending: true` for next nightly job

## Technical Notes

- Multipart upload for files > 5MB (S3 multipart API)
- S3 key format: `content/{contentId}/{filename}`
- Checksum (SHA-256) computed client-side and verified server-side
- Supported MIME types validated server-side

## Dependencies

### Requires
- None within unit (foundational)

### Enables
- 002-publish-content
- 003-preview-content
- 005-blob-integrity

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Unsupported file type (e.g. .exe) | 400 "Unsupported file type" |
| S3 upload failure | 503, metadata not saved (atomic) |
| Duplicate filename for same creator | Allowed (different contentId / S3 key) |

## Out of Scope

- Video/audio upload (future bolt)
- Draft state before publish (open question)
