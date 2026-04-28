---
id: 003-preview-content
unit: 002-content-service
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 002-content-service
implemented: true
---

# Story: 003-preview-content

## User Story

**As a** user with access to content
**I want** to preview content inline
**So that** I can view it without downloading

## Acceptance Criteria

- [ ] **Given** I have access to a content item, **When** I open the detail page, **Then** I see an inline preview (image render / text display / PDF viewer / code block)
- [ ] **Given** the preview URL is requested, **When** generated, **Then** it is a time-limited pre-signed S3 URL (15 min expiry)
- [ ] **Given** I do not have access to a content item, **When** I request the preview URL, **Then** I receive 403
- [ ] **Given** a pre-signed URL expires, **When** I try to use it, **Then** S3 returns 403 (no re-generation without new request)

## Technical Notes

- Pre-signed URL generated via `@aws-sdk/s3-request-presigner`
- Expiry: 15 minutes (configurable via env var)
- Access check via access-service before generating URL
- Supported preview types: image (render), PDF (embed), markdown (render), code (syntax highlight), plain text

## Dependencies

### Requires
- 002-publish-content
- 003-access-service: 007-access-check

### Enables
- None (terminal in content flow)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Unsupported preview type | Show "Preview not available" + file info |
| Pre-signed URL generation failure | 503 |

## Out of Scope

- Download (future bolt)
- Video/audio streaming (future bolt)
