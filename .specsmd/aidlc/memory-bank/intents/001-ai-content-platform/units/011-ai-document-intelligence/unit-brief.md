---
unit: 011-ai-document-intelligence
intent: 001-ai-content-platform
phase: inception
status: planned
unit_type: backend
default_bolt_type: simple-construction-bolt
created: 2026-04-24T09:00:00Z
updated: 2026-04-24T09:00:00Z
---

# Unit Brief: AI Document Intelligence

## Purpose

Automatically enrich uploaded content with AI-generated metadata: a concise description, relevant tags, and a suggested title (when blank). Scanning runs asynchronously after upload so the user is never blocked. Results appear in a "Brief Analysis" section on the content detail page and are pre-populated as editable fields on re-edit.

## Scope

### In Scope
- Async AI scan triggered on every content upload (UI and MCP)
- Bedrock Claude 3.5 Sonnet (multimodal) for image, PDF, text, code analysis
- Job queue backed by PostgreSQL via **pg-boss** (no Kafka, no new infra)
- Generated fields: `ai_description`, `ai_tags[]`, `ai_suggested_title`
- Scan status field on content record: `pending | processing | complete | failed`
- "Brief Analysis" section surfaced on content detail page (read-only display)
- Pre-population of AI suggestions into upload form on re-edit (editable)
- Retry logic: 3 attempts with exponential back-off on Bedrock errors
- API endpoint `GET /api/v1/content/:id/analysis` for polling scan status + result

### Out of Scope
- Synchronous scan during upload (deferred — latency unacceptable)
- User-facing ability to re-trigger scan (future bolt)
- Audio/video analysis (unsupported content types, future bolt)
- Replacing user-supplied metadata — AI fields are additive, never overwrite

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-NEW-1 | On upload, async scan content with Bedrock Claude 3.5 Sonnet to generate description, tags, and suggested title | Must |
| FR-NEW-2 | Expose scan status + result via `GET /api/v1/content/:id/analysis` | Must |
| FR-NEW-3 | Surface "Brief Analysis" section on content detail page showing AI result | Must |
| FR-NEW-4 | Upload form pre-populates AI suggestions as editable fields on re-edit | Should |

---

## Domain Concepts

### Key Entities
| Entity | Description | Attributes |
|--------|-------------|------------|
| ContentAnalysis | AI scan result for a content item | contentId, status, aiDescription, aiTags[], aiSuggestedTitle, attempts, createdAt, completedAt |
| AnalysisJob | pg-boss job payload | contentId, s3Key, mimeType, contentType |

### Key Operations
| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| enqueueAnalysis | Push job to pg-boss queue after upload | contentId, s3Key, mimeType | jobId |
| processAnalysis | Worker: fetch file from S3, call Bedrock, save result | AnalysisJob | ContentAnalysis |
| getAnalysis | Return current scan status + result | contentId | ContentAnalysis |

---

## Story Summary

| Metric | Count |
|--------|-------|
| Total Stories | 5 |
| Must Have | 4 |
| Should Have | 1 |
| Could Have | 0 |

### Stories

| Story ID | Title | Priority | Status |
|----------|-------|----------|--------|
| 001-enqueue-analysis-on-upload | Analysis job enqueued after content upload | Must | Planned |
| 002-bedrock-scan-worker | pg-boss worker calls Bedrock and saves result | Must | Planned |
| 003-analysis-status-api | GET /api/v1/content/:id/analysis endpoint | Must | Planned |
| 004-brief-analysis-ui | "Brief Analysis" section on content detail page | Must | Planned |
| 005-upload-form-prefill | Upload form pre-populates AI suggestions on re-edit | Should | Planned |

---

## Dependencies

### Depends On
| Unit | Reason |
|------|--------|
| 002-content-service | content record + S3 key available post-upload |
| 001-auth-service | auth for the analysis API endpoint |

### Depended By
| Unit | Reason |
|------|--------|
| 012-mcp-tools-v2 | `upload_content` MCP tool triggers same enqueue path |
| 007-ai-content-platform-ui | "Brief Analysis" section + upload form pre-fill |

### External Dependencies
| System | Purpose | Risk |
|--------|---------|------|
| AWS Bedrock (claude-3-5-sonnet) | Multimodal AI scan | Medium — latency, cost, quota |
| pg-boss | PostgreSQL-backed job queue | Low — pure npm, no infra |
| AWS S3 | Fetch file bytes for scanning | Low |

---

## Technical Context

### Suggested Technology
- **pg-boss** (v10) — PostgreSQL job queue, uses existing RDS, zero new infra
- **@aws-sdk/client-bedrock-runtime** — `InvokeModelCommand` with `anthropic.claude-3-5-sonnet-20241022-v2:0`
- Worker runs as a long-lived background process in the same Hono/Node service or a dedicated ECS task
- Bedrock input: base64-encoded file bytes + prompt asking for description, tags (JSON), suggested title
- Store result in new `content_analysis` table (migration required)

### Integration Points
| Integration | Type | Protocol |
|-------------|------|----------|
| pg-boss queue | Internal | PostgreSQL LISTEN/NOTIFY |
| AWS Bedrock | External | AWS SDK (HTTP) |
| AWS S3 | External | AWS SDK (GetObject) |
| Backend API | Internal | Function call (same process) |

### Data Storage
| Data | Type | Volume | Retention |
|------|------|--------|-----------|
| content_analysis rows | PostgreSQL | 1 row per content item | Permanent |
| pg-boss jobs | PostgreSQL (pg-boss schema) | Transient | Auto-purged after completion |

---

## Constraints

- Worker must not block the upload HTTP response — fire-and-forget enqueue only
- Bedrock scan must complete within 30s per item (timeout enforced in worker)
- AI fields are additive — never overwrite user-supplied title/description/tags
- Retry max 3 attempts; after 3 failures set status `failed` (visible in UI)
- pg-boss chosen over Kafka/SQS to avoid new infrastructure dependencies

---

## Success Criteria

### Functional
- [ ] Upload completes immediately; scan status shows `pending` then `complete`
- [ ] Bedrock returns description, tags, suggested title for image, PDF, text, code
- [ ] "Brief Analysis" section visible on content detail page
- [ ] Failed scans show `Analysis unavailable` gracefully (no error page)

### Non-Functional
- [ ] Bedrock scan latency < 30s p95 for files up to 10MB
- [ ] pg-boss queue throughput ≥ 50 jobs/minute on t3.medium RDS

### Quality
- [ ] Worker unit tests mock Bedrock and S3
- [ ] Code coverage > 50%

---

## Bolt Suggestions

| Bolt | Type | Stories | Objective |
|------|------|---------|-----------|
| 011-ai-document-intelligence | simple-construction-bolt | 001–005 | Full async scan pipeline + UI surface |
