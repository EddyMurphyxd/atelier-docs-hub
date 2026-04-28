---
id: 003-analysis-status-api
unit: 011-ai-document-intelligence
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-24T09:00:00Z
assigned_bolt: 011-ai-document-intelligence
implemented: false
---

# Story: 003-analysis-status-api

## User Story

**As a** frontend or MCP client
**I want** to poll an endpoint for AI analysis status and results
**So that** I can show a "Scan in progress" label until the result is ready, then display it

## Acceptance Criteria

- [ ] **Given** a content item with `status = pending`, **When** `GET /api/v1/content/:id/analysis` is called, **Then** response is `{ status: "pending", result: null }`
- [ ] **Given** a content item with `status = complete`, **When** the endpoint is called, **Then** response includes `{ status: "complete", result: { description, tags, suggestedTitle } }`
- [ ] **Given** a content item with `status = failed`, **When** the endpoint is called, **Then** response is `{ status: "failed", result: null, reason: "..." }`
- [ ] **Given** a caller without access to the content, **When** they call the endpoint, **Then** they receive 403
- [ ] **Given** no analysis row exists (old content pre-feature), **When** the endpoint is called, **Then** response is `{ status: "unavailable", result: null }`

## Technical Notes

- Route: `GET /api/v1/content/:id/analysis` — protected by existing JWT middleware + access check
- Returns HTTP 200 in all cases (status is in body, not HTTP status)
- Frontend polls every 3s while `status === "pending"` or `"processing"`; stops on `complete` or `failed`
- Optionally: add `Retry-After: 3` header when status is `pending`/`processing`

## Dependencies

### Requires
- 002-bedrock-scan-worker (result must exist to return)
- 001-auth-service (auth middleware)

### Enables
- 004-brief-analysis-ui (UI reads from this endpoint)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Content ID does not exist | 404 |
| Analysis row exists but result fields are null | Return `status: "processing"` |
| Concurrent poll requests | Idempotent reads; no race condition |

## Out of Scope

- WebSocket / SSE push (polling is sufficient for this use case)
- Admin endpoint to manually re-trigger analysis
