---
id: 004-nightly-embedding
unit: 005-search-service
intent: 001-ai-content-platform
status: draft
priority: should
created: 2026-04-20T00:00:00Z
assigned_bolt: 005-search-service
implemented: false
---

# Story: 004-nightly-embedding

## User Story

**As a** platform operator
**I want** content to be semantically embedded nightly
**So that** related content can be surfaced without impacting upload performance

## Acceptance Criteria

- [ ] **Given** content is uploaded/updated with `embeddingPending: true`, **When** the nightly EventBridge rule fires, **Then** a Lambda function processes all pending items
- [ ] **Given** the Lambda runs, **When** embedding is generated via Bedrock Titan Embed V2, **Then** the vector is stored in RDS pgvector and `embeddingPending` set to false
- [ ] **Given** the embedding job completes, **When** finished, **Then** an EmbeddingJob record is written with runAt, itemsProcessed, status
- [ ] **Given** Bedrock is unavailable, **When** the job runs, **Then** items remain `embeddingPending: true` and retried next night

## Technical Notes

- EventBridge rule: `cron(0 2 * * ? *)` — 2am UTC nightly
- Lambda processes items in batches of 25 (Bedrock rate limit aware)
- Bedrock Titan Embed V2: 1536-dimensional vectors
- pgvector: `vector(1536)` column on `ContentItem`, IVFFlat index
- All Bedrock calls stay within AWS VPC (VPC endpoint for Bedrock)
- Incremental cost: ~$0.02/1M tokens → < $0.05/night at MVP scale

## Dependencies

### Requires
- 002-content-service: 001-upload-content (sets embeddingPending flag)
- pgvector extension enabled in RDS

### Enables
- 005-related-content

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Content item has no extractable text (e.g. binary image) | Skip embedding; log warning; `embeddingPending: false` |
| Lambda timeout (15min) | Partial batch committed; remaining items retry next night |
| pgvector extension not available | Job fails with clear error; operator notified via CloudWatch alarm |

## Out of Scope

- Real-time embedding on upload (async nightly only for v1)
- Image/audio embedding (text-only for v1; Titan Embed V2 is text-based)
