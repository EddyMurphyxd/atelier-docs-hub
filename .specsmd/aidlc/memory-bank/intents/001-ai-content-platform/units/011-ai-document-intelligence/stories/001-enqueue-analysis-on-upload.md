---
id: 001-enqueue-analysis-on-upload
unit: 011-ai-document-intelligence
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-24T09:00:00Z
assigned_bolt: 011-ai-document-intelligence
implemented: false
---

# Story: 001-enqueue-analysis-on-upload

## User Story

**As a** content creator
**I want** the platform to automatically analyse my uploaded content in the background
**So that** I don't have to wait during upload and get enriched metadata without extra work

## Acceptance Criteria

- [ ] **Given** a creator uploads any supported content type (image, PDF, text, code), **When** the upload HTTP response is returned, **Then** an analysis job is already enqueued in pg-boss (status `pending`)
- [ ] **Given** the content record is created, **When** the job is enqueued, **Then** a `content_analysis` row is inserted with `status = pending`
- [ ] **Given** a job is enqueued, **When** the `GET /api/v1/content/:id` response is returned, **Then** it includes `analysisStatus: "pending"` in the payload
- [ ] **Given** enqueue fails (pg-boss error), **When** the upload still completes, **Then** the content is saved and a warning is logged — upload must never fail due to job queue error

## Technical Notes

- `enqueueAnalysis(contentId, s3Key, mimeType)` called from within the content upload handler after the content row is committed to DB
- pg-boss `send('content-analysis', payload)` with `singletonKey: contentId` to prevent duplicate jobs
- `content_analysis` table: `(content_id PK, status, ai_description, ai_tags jsonb, ai_suggested_title, attempts, created_at, completed_at)`
- Migration required: add `content_analysis` table

## Dependencies

### Requires
- 002-content-service (content record + S3 key must exist)

### Enables
- 002-bedrock-scan-worker (worker consumes the job)
- 003-analysis-status-api (polls this status)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Duplicate upload (same contentId) | `singletonKey` prevents double-enqueue |
| pg-boss unavailable at enqueue time | Upload succeeds; log error; manual retry possible later |
| Unsupported MIME type uploaded | Job enqueued; worker skips Bedrock call; status set to `failed` with reason |

## Out of Scope

- Re-triggering analysis manually from UI (future bolt)
- Enqueuing for existing content uploaded before this feature ships (migration script, future bolt)
