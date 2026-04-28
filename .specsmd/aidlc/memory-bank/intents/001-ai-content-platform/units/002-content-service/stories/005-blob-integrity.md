---
id: 005-blob-integrity
unit: 002-content-service
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 002-content-service
implemented: true
---

# Story: 005-blob-integrity

## User Story

**As a** platform operator
**I want** uploaded files to have verified integrity and version history
**So that** content is never silently corrupted

## Acceptance Criteria

- [ ] **Given** a file is uploaded, **When** stored in S3, **Then** S3 versioning is enabled and the object version ID is recorded in RDS
- [ ] **Given** a file is uploaded, **When** the upload completes, **Then** SHA-256 checksum is computed and stored in RDS alongside the S3 key
- [ ] **Given** the stored checksum, **When** a user requests a preview, **Then** checksum is verified against S3 object ETag (or stored value)
- [ ] **Given** checksum mismatch, **When** detected, **Then** 500 is returned and an error is logged for operator review

## Technical Notes

- S3 bucket versioning enabled via Terraform
- S3 server-side encryption (SSE-S3 minimum, SSE-KMS preferred)
- Checksum stored in `ContentItem.checksum` column (SHA-256 hex string)
- S3 ETag for multipart uploads differs from SHA-256 — store computed SHA-256 separately

## Dependencies

### Requires
- 001-upload-content

### Enables
- None (cross-cutting concern)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| S3 object accidentally deleted | Versioning allows recovery; preview returns 404 with operator alert |
| Checksum mismatch on verification | 500 + error log; never serve corrupted content |

## Out of Scope

- Automatic restore from previous version (manual operator action for v1)
