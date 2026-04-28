---
id: 002-bedrock-scan-worker
unit: 011-ai-document-intelligence
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-24T09:00:00Z
assigned_bolt: 011-ai-document-intelligence
implemented: false
---

# Story: 002-bedrock-scan-worker

## User Story

**As a** platform operator
**I want** a background worker to call Bedrock Claude 3.5 Sonnet with the uploaded file
**So that** AI-generated description, tags, and title are stored and ready for display

## Acceptance Criteria

- [ ] **Given** a job is in the pg-boss queue, **When** the worker picks it up, **Then** it sets `status = processing` in `content_analysis`
- [ ] **Given** the worker has the S3 key, **When** it calls Bedrock, **Then** it passes the file as base64 with a structured prompt requesting JSON output `{ description, tags: string[], suggestedTitle }`
- [ ] **Given** Bedrock returns a valid response, **When** the worker parses it, **Then** `content_analysis` is updated with `status = complete`, `ai_description`, `ai_tags`, `ai_suggested_title`, and `completed_at`
- [ ] **Given** Bedrock returns an error or times out (>30s), **When** the worker catches it, **Then** `attempts` is incremented; if `attempts < 3` the job is retried with exponential back-off; if `attempts >= 3` status is set to `failed`
- [ ] **Given** the worker is running, **When** the service starts, **Then** it registers the `content-analysis` pg-boss worker and begins polling

## Technical Notes

- Bedrock model: `anthropic.claude-3-5-sonnet-20241022-v2:0` via `InvokeModelCommand`
- Prompt strategy: send file as base64 image/document block; request structured JSON output
- Supported MIME for Bedrock vision: `image/jpeg`, `image/png`, `image/gif`, `image/webp`, `application/pdf`
- Text/code files: send as text block (no base64 needed)
- Files > 10MB: truncate to first 10MB before sending (log warning)
- pg-boss retry: use `retryLimit: 3, retryDelay: 30, retryBackoff: true`
- Worker should parse Bedrock JSON defensively — fallback to empty values if malformed

## Dependencies

### Requires
- 001-enqueue-analysis-on-upload (job must exist in queue)

### Enables
- 003-analysis-status-api (result available to query)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Bedrock quota exceeded (ThrottlingException) | Retry with back-off; count against attempts |
| File deleted from S3 before worker runs | Set status `failed` with reason `source_unavailable` |
| Bedrock returns non-JSON or truncated JSON | Store raw response in `ai_raw`; parse best-effort; mark `complete` |
| PDF > 10MB | Truncate; note in log; continue with truncated input |

## Out of Scope

- Streaming Bedrock responses (not needed for batch job)
- Audio/video analysis
